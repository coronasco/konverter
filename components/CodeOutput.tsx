// Display-only highlighting. Large documents keep a single text node.
export default function CodeOutput({ value }: { value: string }) {
  if (value.length > 30000) return <code>{value}</code>
  const tokens = value.split(/("[^"\n]*"|'[^'\n]*'|<\/?[A-Za-z][\w:-]*|\b(?:import|from|export|default|function|return|type|const)\b)/g)
  return <code>{tokens.map((token, index) => <span key={index} className={/^["']/.test(token) ? 'text-[#e7d48c]' : /^<|^(import|from|export|default|function|return|type|const)$/.test(token) ? 'text-[#ff9fb2]' : undefined}>{token}</span>)}</code>
}
