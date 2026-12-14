import {useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {CornerDownLeft, Sparkles, Undo2} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from '@/components/ui/card'
import {MetalPromptBar} from '@/components/spectrumui/metal-prompt-bar'
import {Separator} from '@/components/ui/separator'
import {describePromptEdit} from '../shared/prompt-edits.mjs'

type Edit = Parameters<typeof describePromptEdit>[0]
type Plan = {edits:Edit[];unsupported:string[];target:string}
type Result = {applied:number;skipped:string[];generate:boolean;generated?:boolean}
type Bridge = {attach:(file:File)=>Promise<string>; plan:(prompt:string)=>Promise<Plan>; apply:(plan:Plan)=>Promise<Result>; undo:()=>void}
const examples = [
  'Auto edit this reel with captions, graphics and music',
  'Add a hen PNG at 1.2 seconds',
  'Add Bottom Vignette for 4 seconds',
  'Set background music to 25%',
]
function EditorPrompt({attach,plan,apply,undo}:Bridge){
  const fileInput=useRef<HTMLInputElement>(null)
  const [input,setInput]=useState('')
  const [proposal,setProposal]=useState<Plan>()
  const [working,setWorking]=useState(false)
  const [summary,setSummary]=useState('')
  const [error,setError]=useState('')
  const [canUndo,setCanUndo]=useState(false)
  async function submit(){
    const prompt=input.trim()
    if(!prompt||working)return
    setWorking(true)
    setProposal(undefined)
    setError('')
    setSummary('')
    try {setProposal(await plan(prompt))}
    catch(error){setError(error instanceof Error?error.message:'Could not prepare edits.')}
    finally{setWorking(false)}
  }
  async function applyPlan(){
    if(!proposal||working)return
    setWorking(true)
    setError('')
    try {
      const result=await apply(proposal)
      setSummary([
        result.applied ? `Applied ${result.applied} ${result.applied===1?'edit':'edits'}.` : '',
        result.generated ? 'Captions generated.' : '',
        result.skipped.length ? 'Skipped because the required media or timeline space was unavailable: '+result.skipped.join(', ') : '',
      ].filter(Boolean).join(' '))
      if(result.applied||result.generated)setCanUndo(true)
      setProposal(undefined)
      setInput('')
    } catch(error){setError(error instanceof Error?error.message:'Could not apply edits.')}
    finally{setWorking(false)}
  }
  return <Card className="prompt-card">
    <CardHeader className="prompt-heading">
      <CardTitle><Sparkles size={17} aria-hidden="true"/> Edit with a prompt</CardTitle>
      <CardDescription>Describe a change and review it before applying. Generating missing captions uses transcription credits.</CardDescription>
    </CardHeader>
    <Separator/>
    <CardContent className="prompt-content">
      {!proposal&&!working&&!summary&&!error&&<div className="prompt-examples">
        {examples.map(example=><Button key={example} type="button" variant="outline" onClick={()=>setInput(example)}><span>{example}</span><CornerDownLeft data-icon="inline-end" aria-hidden="true"/></Button>)}
      </div>}
      {working&&<p role="status" className="prompt-status">Preparing edit plan…</p>}
      {error&&<p role="alert" className="prompt-error">{error}</p>}
      {summary&&<p role="status" className="prompt-status">{summary}</p>}
      {proposal&&<section className="prompt-plan" aria-label="Proposed edits">
        <p className="prompt-target">{proposal.target}</p>
        {proposal.edits.length>0&&<ul>{proposal.edits.map((edit,index)=><li key={index}>{describePromptEdit(edit)}</li>)}</ul>}
        {proposal.unsupported.length>0&&<p className="prompt-status">Couldn’t plan: {proposal.unsupported.join('; ')}.</p>}
        <div className="prompt-plan-actions">
          {proposal.edits.length>0&&<Button size="sm" type="button" disabled={working} onClick={()=>void applyPlan()}>Apply edits</Button>}
          <Button size="sm" type="button" variant="ghost" onClick={()=>setProposal(undefined)}>Dismiss</Button>
        </div>
      </section>}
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
        setProposal(undefined)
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
  createRoot(element).render(<EditorPrompt {...bridge}/>)
}
