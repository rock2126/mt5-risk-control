"""Create a consistent LEX MySQL backup, restoring dependent views after their base tables."""

import argparse
import os
import subprocess
import tempfile
from pathlib import Path
from xml.etree import ElementTree


def backup(container, target):
    docker = ["docker", "exec", "-i", container]
    mysql = docker + [
        "sh",
        "-c",
        'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot "$MYSQL_DATABASE" "$@"',
        "mysql",
    ]

    def query(sql):
        return subprocess.check_output(
            mysql + ["--batch", "--skip-column-names"], input=sql, text=True
        ).splitlines()

    (database,) = query("SELECT DATABASE()")
    views = set(
        query(
            "SELECT table_name FROM information_schema.views WHERE table_schema=DATABASE()"
        )
    )
    edges = query(
        "SELECT view_name,table_name FROM information_schema.view_table_usage WHERE view_schema=DATABASE() AND table_schema=DATABASE()"
    )
    dependencies = {view: set() for view in views}
    for edge in edges:
        view, table = edge.split("\t")
        if table in views:
            dependencies[view].add(table)
    definitions = []
    while dependencies:
        ready = sorted(v for v, requires in dependencies.items() if not requires)
        if not ready:
            raise ValueError("Circular view dependencies")
        for view in ready:
            name = "`" + view.replace("`", "``") + "`"
            output = subprocess.check_output(
                mysql + ["--xml"], input=("SHOW CREATE VIEW " + name).encode()
            )
            definition = ElementTree.fromstring(output).find(
                "./row/field[@name='Create View']"
            )
            if definition is None or not definition.text:
                raise ValueError("Missing view definition")
            definitions.append(definition.text + ";\n")
            del dependencies[view]
        for requires in dependencies.values():
            requires.difference_update(ready)
    subprocess.run(
        docker
        + [
            "sh",
            "-c",
            'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysqldump -uroot --single-transaction --no-tablespaces --hex-blob --set-gtid-purged=OFF "$@" "$MYSQL_DATABASE"',
            "mysqldump",
            *["--ignore-table=" + database + "." + v for v in sorted(views)],
        ],
        stdout=target,
        check=True,
    )
    for definition in definitions:
        target.write(definition.encode())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db-container", required=True)
    parser.add_argument("output", type=Path)
    options = parser.parse_args()
    with tempfile.NamedTemporaryFile(
        dir=options.output.resolve().parent, delete=False
    ) as stream:
        path = Path(stream.name)
        try:
            backup(options.db_container, stream)
            stream.flush()
            os.fsync(stream.fileno())
            # Refuse to overwrite a previous successful backup.
            os.link(path, options.output)
        finally:
            path.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
