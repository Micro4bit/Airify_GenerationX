import React,{useEffect,useRef,useState} from 'react'
import {Keyboard,Linking,Pressable,ScrollView,Text,TextInput,View} from 'react-native'
import {WebView} from 'react-native-webview'
import {destination,focusPoint,hint} from '../shared/destination'
import {origin} from './hostatom'
import {s} from './MobileLayout'

const url=origin+'/picker.html?v=osm2'
const source={uri:url}
export function DestinationMap({rows}:{rows:{id:string;at:number;pm25:number}[]}){
  const [query,setQuery]=useState('')
  const [selected,setSelected]=useState('th-10')
  const [,tick]=useState(0)
  const picker=useRef<WebView<object>>(null)
  useEffect(()=>{
    const timer=setInterval(()=>tick(x=>x+1),30000)
    return ()=>clearInterval(timer)
  },[])
  const data=destination(rows,query,selected)
  function focus(text:string,id:string){
    const target=focusPoint(text,id)
    if(target)picker.current?.postMessage(JSON.stringify(target))
  }
  function select(id:string){setSelected(id);setQuery('');focus('',id);Keyboard.dismiss()}
  return <>
    <TextInput style={{backgroundColor:'white',padding:14,borderRadius:16}} placeholder={hint}
      accessibilityLabel="ค้นหาจังหวัดหรือพิกัด" value={query} onChangeText={text=>{setQuery(text);focus(text,selected)}} autoCorrect={false}/>
    {!!query.trim() && !!data.matches.length && <ScrollView horizontal keyboardShouldPersistTaps="handled">
      {data.matches.map(t=><Pressable key={t.id} onPress={()=>select(t.id)} style={{padding:10}}>
        <Text style={{color:'#5036ce'}}>{t.name}</Text>
      </Pressable>)}
    </ScrollView>}
    <View style={s.card} accessibilityLiveRegion="polite">
      <Text style={s.cardTitle}>{data.title}</Text>
      <Text><Text style={{fontSize:32,fontWeight:'700',color:'#5036ce'}}>{data.value}</Text> µg/m³</Text>
      <Text>{data.detail}</Text>
      <Text style={{color:'#55647a'}}>Air4Thai {data.time}</Text>
    </View>
    <Text>แตะแผนที่หรือลากหมุดเพื่อเลือกจุดหมาย</Text>
    <View style={{height:370,borderRadius:20,overflow:'hidden'}} onStartShouldSetResponderCapture={()=>{Keyboard.dismiss();return false}}>
      <WebView<object> ref={picker} source={source} applicationNameForUserAgent="Airify/0.2" scrollEnabled={false}
        onShouldStartLoadWithRequest={r=>{
          if(r.url==='https://www.openstreetmap.org/copyright')void Linking.openURL(r.url)
          return r.url===url
        }}
        onMessage={e=>{
          if(e.nativeEvent.url!==url)return
          try {
            const {type,lat,lng}=JSON.parse(e.nativeEvent.data)
            if(type==='ready')focus(query,selected)
            if(type==='pin'&&Number.isFinite(lat)&&Number.isFinite(lng))setQuery(lat.toFixed(6)+', '+lng.toFixed(6))
          } catch { return }
        }} renderError={()=><Text>เปิดแผนที่ไม่ได้ กรุณาตรวจสอบการเชื่อมต่อ</Text>}/>
    </View>
  </>
}
