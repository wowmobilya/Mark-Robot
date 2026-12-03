import { useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Pressable, Text, TextInput, View } from 'react-native';

const labels = {
  ar:['ابحث عن أداة أو اختصار','لا توجد اختصارات مطابقة'],
  en:['Find a tool or shortcut','No matching shortcuts'],
  tr:['Araç veya kısayol ara','Eşleşen kısayol yok'],
  fr:['Rechercher un outil ou un raccourci','Aucun raccourci correspondant'],
  ru:['Найти инструмент или сочетание','Сочетания не найдены']
};
const normalize = text => text.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().trim();

export function ShortcutGuide({commands, language, colors, onRun, onReady}) {
  const [search,setSearch] = useState('');
  const [focused,setFocused] = useState('');
  const [wide,setWide] = useState(false);
  const rtl = language === 'ar';
  const [placeholder,empty] = labels[language] || labels.en;
  const words = normalize(search).split(/\s+/);
  const matches = commands.filter(({label,keys}) => words.every(word => normalize(label+' '+keys).includes(word)));
  useLayoutEffect(onReady,[onReady]);
  const border = target => ({borderWidth:2,borderColor:focused===target?colors.accent:colors.line,borderRadius:9});
  return <View dir={rtl?'rtl':'ltr'} onLayout={e=>setWide(e.nativeEvent.layout.width>=470)} style={{gap:8}}>
    <TextInput accessibilityLabel={placeholder} placeholder={placeholder} value={search}
      onChangeText={setSearch} onFocus={()=>setFocused('search')} onBlur={()=>setFocused('')}
      autoCorrect={false} autoCapitalize="none" placeholderTextColor={colors.muted}
      style={{...border('search'),paddingHorizontal:10,minHeight:44,color:colors.text,
        backgroundColor:colors.surface,fontSize:16,textAlign:rtl?'right':'left'}} />
    <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:6}}>
      {matches.map(({command,label,keys}) =>
        <Pressable key={command} accessibilityRole="button" accessibilityLabel={label+' · '+keys}
          onFocus={()=>setFocused(command)} onBlur={()=>setFocused('')} onPress={()=>onRun(command)}
          style={({pressed})=>({...border(command),paddingHorizontal:10,paddingVertical:7,minHeight:44,
            width:wide?'49%':'100%',flexDirection:'row',alignItems:'center',justifyContent:'space-between',
            gap:8,backgroundColor:pressed?colors.line:colors.surface})}>
          <Text style={{color:colors.text,fontSize:14,flexShrink:1,textAlign:rtl?'right':'left'}}>{label}</Text>
          <Text dir="ltr" style={{color:colors.muted,fontFamily:'monospace',fontSize:13}}>{keys}</Text>
        </Pressable>)}
      {!matches.length&&<Text accessibilityLiveRegion="polite" style={{color:colors.muted}}>{empty}</Text>}
    </View>
  </View>;
}

export function mountGuide(host,props) {
  const tree=createRoot(host);
  tree.render(<ShortcutGuide {...props}/>);
  return ()=>tree.unmount();
}
