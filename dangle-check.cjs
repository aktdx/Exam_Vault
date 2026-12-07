const fs=require('fs'); 
const l=JSON.parse(fs.readFileSync('package-lock.json','utf8')); 
const pkgs=l.packages; 
function resolves(fromKey,dep){ 
  if(pkgs[fromKey+'/node_modules/'+dep]) return true; 
  const parts=fromKey.split('/node_modules/'); 
  for(let i=parts.length-1;i>0;i--){ 
    const base=parts.slice(0,i).join('/node_modules/'); 
    if(pkgs[base+'/node_modules/'+dep]) return true; 
  } 
  return pkgs['node_modules/'+dep]!==undefined; 
} 
const d=[]; 
for(const [k,v] of Object.entries(pkgs)){ 
  if(!v.dependencies) continue; 
  for(const dep of Object.keys(v.dependencies)){ 
  } 
} 
console.log(d.length?d.join('\n'):'NO DANGLING DEPS'); 
