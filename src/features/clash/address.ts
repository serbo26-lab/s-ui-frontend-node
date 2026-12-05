export type Truth = boolean | undefined
function ipv4(value:string):bigint|undefined{
  const parts=value.split('.')
  if(parts.length!==4||parts.some(x=>!/^\d{1,3}$/.test(x)||Number(x)>255))return
  return parts.reduce((n,x)=>(n<<8n)+BigInt(x),0n)
}
export function parseIP(value:string):{n:bigint;bits:number}|undefined{
  if(!value.includes(':')){const n=ipv4(value);return n===undefined?undefined:{n,bits:32}}
  let text=value.toLowerCase()
  if(text.includes(':::') || (text.startsWith(':')&&!text.startsWith('::')) || (text.endsWith(':')&&!text.endsWith('::')))return
  if(text.includes('.')){
    const i=text.lastIndexOf(':');const n=ipv4(text.slice(i+1))
    if(n===undefined)return
    text=text.slice(0,i+1)+(n>>16n).toString(16)+':'+(n&65535n).toString(16)
  }
  const split=text.split('::')
  if(split.length>2)return
  const head=split[0]?.split(':').filter(Boolean)??[]
  const tail=split[1]?.split(':').filter(Boolean)??[]
  if((split.length===1&&head.length!==8)||(split.length===2&&head.length+tail.length>=8))return
  const parts=split.length===1?head:[...head,...new Array(8-head.length-tail.length).fill('0'),...tail]
  if(parts.some(x=>!/^[0-9a-f]{1,4}$/.test(x)))return
  return {n:parts.reduce((n,x)=>(n<<16n)+BigInt('0x'+x),0n),bits:128}
}
export function cidrMatch(address:string|undefined,range:string):Truth{
  if(!address)return
  const [addr,len,...extra]=range.split('/')
  if(!addr||len===undefined||!/^\d+$/.test(len)||extra.length)return
  const a=parseIP(address),b=parseIP(addr),mask=Number(len)
  if(!a||!b||mask>b.bits)return
  if(a.bits!==b.bits)return false
  const shift=BigInt(a.bits-mask)
  return (a.n>>shift)===(b.n>>shift)
}
