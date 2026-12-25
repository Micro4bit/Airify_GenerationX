import React,{useEffect,useState} from 'react'
import {Pressable,ScrollView,Text,TextInput,View} from 'react-native'
import Svg,{G,Path,Text as Label} from 'react-native-svg'
import {destination,hint,hex,legend} from '../shared/destination'
import {s} from './MobileLayout'

export function DestinationMap({rows,onSelect}:{onSelect:()=>void;rows:{id:string;at:number;pm25:number}[]}){
  const [query,setQuery]=useState('')
  const [selected,setSelected]=useState('th-10')
  const [,tick]=useState(0)
  useEffect(()=>{
    const timer=setInterval(()=>tick(x=>x+1),30000)
    return ()=>clearInterval(timer)
  },[])
  const data=destination(rows,query,selected)
  function select(id:string){setSelected(id);setQuery('');onSelect()}
  return <>
    <Text>คุณจะไปที่ไหน?</Text>
    <TextInput style={{backgroundColor:'white',padding:14,borderRadius:16}} placeholder={hint}
      accessibilityLabel="ค้นหาจังหวัดหรือพิกัด" value={query} onChangeText={setQuery} autoCorrect={false}/>
    {!!query.trim() && !!data.matches.length && <ScrollView horizontal keyboardShouldPersistTaps="handled">
      {data.matches.map(t=><Pressable key={t.id} onPress={()=>select(t.id)} style={{padding:10}}>
        <Text style={{color:'#5036ce'}}>{t.name}</Text>
      </Pressable>)}
    </ScrollView>}
    <View style={s.card} accessibilityLiveRegion="polite">
      <Text style={s.cardTitle}>{data.title}</Text>
      <Text><Text style={{fontSize:42,fontWeight:'700',color:'#5036ce'}}>{data.value}</Text> µg/m³</Text>
      <Text>{data.detail}</Text>
      <Text style={{color:'#55647a'}}>Air4Thai {data.time}</Text>
    </View>
    <Text>เลือกจังหวัด หรือวางพิกัดเพื่อดูค่าประมาณจาก CoreEngine ในพื้นที่ที่รองรับ</Text>
    <View style={s.card}>
      <Svg width="100%" height={480} viewBox="0 0 342 636">
        {data.cells.map(t=><G key={t.id} x={t.x} y={t.y} onPress={()=>select(t.id)} accessibilityLabel={t.name}>
          <Path d={hex} fill={t.fill} stroke={t.active?'#5036ce':'none'} strokeWidth={2.5}/>
          <Label y={4} textAnchor="middle" fontWeight="600" fill="#172233" fontSize={12}>{t.short}</Label>
        </G>)}
      </Svg>
      <Text>{legend}</Text>
    </View>
  </>
}
