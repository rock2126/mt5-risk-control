"""Local read-only Manager API contract fixture for integration tests."""
from http.server import BaseHTTPRequestHandler, HTTPServer
from datetime import datetime, timezone
import json
import sys


class Manager(BaseHTTPRequestHandler):
    def do_POST(self):
        request = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        login = "7001"
        if self.path != "/api/v1/manager/queries" or request.get("login") != login:
            self.send_error(400)
            return
        now = int(datetime.now(timezone.utc).timestamp() * 1000)
        position = dict(Login=login, Position="8001", Symbol="EURUSD", Action=0, VolumeExt=150000000,
                        PriceOpen="1.1", PriceCurrent="1.11", Profit="15", Storage=0, TimeCreateUtcMsc=now-60000)
        values = {
            "USER": dict(Login=login, Group="demo/risk"), "GROUP": dict(Group="demo/risk", Currency="USD"),
            "ACCOUNT": dict(Login=login, Balance=10000, Equity=10015, Margin=200, MarginFree=9815, Credit=0, MarginLevel=5007.5),
            "POSITIONS": [position], "ORDERS": [], "DEALS": [], "RATE_SELL": dict(Rate="1.10"),
            "QUOTE_CONTEXT": dict(User=dict(Login=login, Group="demo/risk"),
                Symbol=dict(Symbol="EURUSD", ContractSize=100000, Point="0.00001", Digits=5, CurrencyBase="EUR", CurrencyProfit="USD"),
                Tick=dict(Symbol="EURUSD", SourceTimeMsc=now, Bid="1.11", Ask="1.12"))
        }
        if request.get("operation") not in values:
            self.send_error(400)
            return
        body = json.dumps({"data": values[request["operation"]]}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    HTTPServer(("127.0.0.1", int(sys.argv[1])), Manager).serve_forever()
