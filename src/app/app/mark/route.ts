import { ImageResponse } from 'next/og';
import { createElement as h } from 'react';
export function GET(req: Request) {
  const size=Number(new URL(req.url).searchParams.get('size'))===192?192:512;
  return new ImageResponse(h('div',{style:{display:'flex',width:'100%',height:'100%',background:'#354b34',alignItems:'center',justifyContent:'center'}},
    h('svg',{width:size*.76,height:size*.76,viewBox:'0 0 200 200'},
      h('path',{d:'M100 176V94 M100 167Q50 170 34 116Q92 119 100 167 M100 149Q106 103 165 98Q150 150 100 149',fill:'#c3d4a8',stroke:'#c3d4a8',strokeWidth:6}),
      h('path',{d:'M100 110C66 108 46 76 47 32Q71 37 82 54Q86 32 100 15Q114 31 118 54Q133 37 153 32Q156 100 100 110',fill:'#ffd2bd'}))),{width:size,height:size});
}
