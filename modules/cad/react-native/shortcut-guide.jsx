import { useLayoutEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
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
  useLayoutEffect(()=>{onReady?.();},[onReady]);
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

const paletteLabels = {
  ar:['فتح لوحة الاختصارات','اختصارات الرسم','إغلاق'], en:['Open shortcut palette','Drawing shortcuts','Close'],
  fr:['Ouvrir la palette','Raccourcis de dessin','Fermer'], tr:['Kısayol panelini aç','Çizim kısayolları','Kapat'],
  ru:['Открыть палитру','Команды черчения','Закрыть']
};

function GuidePanel({host, ...props}) {
  const [open,setOpen] = useState(false);
  const [expand,title,close] = paletteLabels[props.language] || paletteLabels.en;
  const direction = props.language === 'ar' ? 'rtl' : 'ltr';
  const invoked = useRef(false);
  useLayoutEffect(()=>{
    const parents=[];
    for(let node=host.parentElement;node;node=node.parentElement) if(node.tagName==='DETAILS') parents.push(node);
    const sync=()=>{if(parents.some(node=>!node.open))setOpen(false);};
    parents.forEach(node=>node.addEventListener('toggle',sync));
    return ()=>parents.forEach(node=>node.removeEventListener('toggle',sync));
  },[host]);
  return <>
    <Dialog.Root open={open} onOpenChange={value=>{if(value)invoked.current=false;setOpen(value);}}>
      <Dialog.Trigger className="cad-button cad-palette-trigger">{expand}</Dialog.Trigger>
      <Dialog.Portal container={document.fullscreenElement || document.body}>
        <Dialog.Overlay className="cad-palette-overlay"/>
        <Dialog.Content dir={direction} className="cad-shortcut-palette" aria-describedby={undefined}
          style={{backgroundColor:props.colors.surface,color:props.colors.text,borderColor:props.colors.line}}
          onCloseAutoFocus={event=>{if(invoked.current)event.preventDefault();}}>
          <header><Dialog.Title>{title}</Dialog.Title><Dialog.Close className="cad-button" aria-label={close}>×</Dialog.Close></header>
          <ShortcutGuide {...props} onReady={undefined} onRun={command=>{
            invoked.current=true;setOpen(false);props.onRun(command);
          }}/>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
    <ShortcutGuide {...props}/>
  </>;
}

export function mountGuide(host,props) {
  const tree=createRoot(host);
  tree.render(<GuidePanel {...props} host={host}/>);
  return ()=>tree.unmount();
}
