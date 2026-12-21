const fs=require('fs'),T=require('three')
const count=g=>(g.index||g.attributes.position).count/3
const oval=count(new T.SphereGeometry(1,16,10))
const tube=(n=12,r=8)=>n*r*2,patch=(u,v)=>2*u*v
const cost={
acorn:2*patch(36,6)+tube(8,9)+16*oval+patch(16,9)+2*patch(16,6)+tube(20,7),
clover:2*tube()+3*patch(14,15),
daisy:tube()+oval+14*patch(4,7)+2*patch(10,14),
toadstool:tube()+11*oval,
sedge:7*patch(10,14),sprout:3*patch(10,14),
root:4*tube(36,14),
trailingVine:tube()+3*patch(10,14),
lanterns:tube()+4*(tube(2)+3*oval),
fork:3*tube()+4*oval,
gutter:patch(8,10)+3*tube()+3*oval,
dew:3*oval
}
const tiers=require('./counts.json')
let rows=Object.keys(cost).map(k=>[k,cost[k],...tiers[k]])
let total=rows.reduce((a,row)=>a.map((v,i)=>v+row[i+1]),[0,0,0,0])
console.log(rows,total)
fs.writeFileSync('budget.csv',[['Asset','Dewvale prototype','Near','Middle','Far'],...rows,['One of each',...total]].map(row=>row.join(',')).join('\n')+'\n')
