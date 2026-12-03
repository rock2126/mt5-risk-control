export class Mt5Sidecar {
  constructor(baseUrl, allowedLogins = []) { this.baseUrl = baseUrl; this.allowed = new Set(allowedLogins); }
  async request(path, body) {
    if (!this.baseUrl) throw Object.assign(new Error('MT5_SIDECAR_URL is not configured'), {status:503});
    const response = await fetch(new URL(path, this.baseUrl), {method:body?'POST':'GET', headers:{'Content-Type':'application/json'}, body:body?JSON.stringify(body):undefined, signal:AbortSignal.timeout(15000)});
    const result = await response.json();
    if (!response.ok) throw Object.assign(new Error(result.error?.message || 'MT5 sidecar unavailable'), {status:response.status});
    return result;
  }
  health() { return this.request('/api/v1/manager/health'); }
  symbols() { return this.request('/api/v1/symbols'); }
  query(input) {
    if (!['USER','ACCOUNT','POSITIONS','ORDERS','DEALS'].includes(input.operation)) throw Object.assign(new Error('Unsupported read operation'),{status:400});
    if (!this.allowed.has(String(input.login))) throw Object.assign(new Error('MT5 account is not in FINCTRA_MT5_LOGINS'),{status:403});
    const body={operation:input.operation,login:String(input.login)};
    if(input.operation==='DEALS') {
      if(!Number.isInteger(input.fromSeconds)||!Number.isInteger(input.toSeconds)||input.toSeconds<=input.fromSeconds) throw Object.assign(new Error('A valid history interval is required'),{status:400});
      Object.assign(body,{fromSeconds:input.fromSeconds,toSeconds:input.toSeconds,offset:Math.max(0,Number(input.offset)||0),total:Math.min(1000,Math.max(1,Number(input.total)||100))});
    }
    return this.request('/api/v1/manager/queries',body);
  }
}
