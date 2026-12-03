import {spawn} from 'node:child_process';
const children=[spawn(process.execPath,['--env-file-if-exists=.env','server.mjs'],{stdio:'inherit'}),spawn(process.execPath,['node_modules/vite/bin/vite.js','--config','web/vite.config.ts'],{stdio:'inherit'})];
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{children.forEach(c=>c.kill(signal));process.exit();});
children.forEach(c=>c.on('exit',code=>{if(code){children.forEach(p=>p.kill());process.exit(code);}}));
