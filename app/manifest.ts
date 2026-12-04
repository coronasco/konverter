import { MetadataRoute } from 'next'
export default function manifest(): MetadataRoute.Manifest {
  return { name:'Konverter',short_name:'Konverter',description:'Browser tools for frontend files and everyday work.',start_url:'/',scope:'/',display:'standalone',background_color:'#F6F8F7',theme_color:'#087F5B',icons:[{src:'/icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any'}] }
}
