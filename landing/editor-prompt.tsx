import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {CornerDownLeft, Sparkles, Undo2, LoaderCircle, Check} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from '@/components/ui/card'
import {MetalPromptBar} from '@/components/spectrumui/metal-prompt-bar'
import {ChainOfThought,ChainOfThoughtStep,ChainOfThoughtTrigger} from '@/components/ui/chain-of-thought'
import {Separator} from '@/components/ui/separator'


type Edit = Parameters<typeof describePromptEdit>[0]
type Plan = {edits:Edit[];unsupported:string[];target:string}
type Result = {applied:number;skipped:string[];generate:boolean;generated?:boolean}
type Bridge = {attach:(file:File)=>Promise<string>; plan:(prompt:string,automatic?:boolean)=>Promise<Plan>; apply:(plan:Plan)=>Promise<Result>; undo:()=>void}
const examples = [
  'Auto edit this reel with captions, graphics and music',
  'Add a hen PNG at 1.2 seconds',
  'Add Bottom Vignette for 4 seconds',
  'Set background music to 25%',
]
function EditorPrompt({attach,plan,apply,undo,bind}:Bridge & {bind:(submit:(prompt:string)=>void)=>void}){
  const fileInput=useRef<HTMLInputElement>(null)
  const [input,setInput]=useState('')
  const [working,setWorking]=useState(false)
  const [stage,setStage]=useState(0)
  const [summary,setSummary]=useState('')
  const [error,setError]=useState('')
  const [canUndo,setCanUndo]=useState(false)
  const busy=useRef(false)
  async function submit(value=input,automatic=false){
    const prompt=value.trim()
    if(!prompt||busy.current)return
    busy.current=true
    setWorking(true)
    setStage(0)
    setError('')
    setSummary('')
    try {
      const proposal=await plan(prompt,automatic)
      if(!proposal.edits.length){setSummary('No edits were applied. '+proposal.unsupported.join(' '));return}
      setStage(1)
      const result=await apply(proposal)
      setStage(2)
      setSummary([result.applied?`Applied ${result.applied} edits.`:'No edits were applied.',
        result.generated?'Captions generated.':'',...result.skipped,...proposal.unsupported].filter(Boolean).join(' '))
      if(result.applied||result.generated)setCanUndo(true)
      setInput('')
    }catch(error){setError(error instanceof TypeError?'Connection interrupted. Try sending the prompt again.':error instanceof Error?error.message:'Could not apply edits.')}
    finally{busy.current=false;setWorking(false)}
  }
  useEffect(()=>{bind(prompt=>void submit(prompt,true))},[plan,apply,bind])
  return <Card className="prompt-card">
    <CardHeader className="prompt-heading">
      <CardTitle><Sparkles size={17} aria-hidden="true"/> Edit with a prompt</CardTitle>
      <CardDescription>Send a prompt to apply edits directly. Generating missing captions uses transcription credits.</CardDescription>
    </CardHeader>
    <Separator/>
    <CardContent className="prompt-content">
      {!working&&!summary&&!error&&<div className="prompt-examples">
        {examples.map(example=><Button key={example} type="button" variant="outline" onClick={()=>setInput(example)}><span>{example}</span><CornerDownLeft data-icon="inline-end" aria-hidden="true"/></Button>)}
      </div>}
      {(working||stage===2)&&<div aria-live="polite"><ChainOfThought>
        {['Analyze captions and video','Match media and apply timeline edits'].map((label,index)=><ChainOfThoughtStep key={label}>
          <ChainOfThoughtTrigger disabled swapIconOnHover={false}
            leftIcon={stage>index?<Check size={16}/>:stage===index&&working?<LoaderCircle size={16} className="animate-spin"/>:undefined}>
            {label}
          </ChainOfThoughtTrigger>
        </ChainOfThoughtStep>)}
      </ChainOfThought></div>}
      {error&&<p role="alert" className="prompt-error">{error}</p>}
      {summary&&<p role="status" className="prompt-status">{summary}</p>}
      {canUndo&&<Button size="sm" type="button" variant="ghost" onClick={()=>{
        setError('')
        try {undo();setSummary('Prompt edits undone.');setCanUndo(false)}
        catch(error){setError(error instanceof Error?error.message:'Could not undo edits.');setCanUndo(false)}
      }}><Undo2 data-icon="inline-start" aria-hidden="true"/>Undo prompt edits</Button>}
    </CardContent>
    <div className="prompt-form">
      <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp,video/*,.mkv" hidden onChange={async event=>{
        const file=event.currentTarget.files?.[0]
        event.currentTarget.value=''
        if(!file)return
        setWorking(true)
        setError('')

        try {setSummary(await attach(file))}
        catch(error){setError(error instanceof Error?error.message:'Could not attach media.')}
        finally {setWorking(false)}
      }}/>
      <MetalPromptBar theme="light" chips={[]} value={input} onValueChange={setInput} disabled={working}
        placeholder="What would you like to change?" onSubmit={()=>void submit()} onAttach={()=>fileInput.current?.click()}/>
    </div>
  </Card>
}
export function mountEditorPrompt(element:HTMLElement,bridge:Bridge){
  return new Promise<(prompt:string)=>void>(resolve=>{
    createRoot(element).render(<EditorPrompt {...bridge} bind={resolve}/>)
  })
}
