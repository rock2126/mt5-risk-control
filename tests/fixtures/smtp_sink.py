"""SMTP receiver used only inside the disposable Compose test network."""

import asyncore
import json
import smtpd
from email import policy
from email.parser import BytesParser
from pathlib import Path


class Sink(smtpd.SMTPServer):
    def process_message(self, peer, mailfrom, rcpttos, data, **kwargs):
        parsed = BytesParser(policy=policy.default).parsebytes(data)
        with Path("/tmp/received").open("a") as log:
            log.write(json.dumps([mailfrom, rcpttos, str(parsed["Subject"])]) + "\n")


Sink(("0.0.0.0", 2525), None)
asyncore.loop()
