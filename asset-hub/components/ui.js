import {Slot} from 'radix-ui'
import {cva} from 'class-variance-authority'
import {twMerge} from 'tailwind-merge'

const button=cva('inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50',
  {variants:{variant:{default:'bg-primary text-primary-foreground hover:opacity-90',outline:'border border-border hover:bg-muted',
    ghost:'text-muted-foreground hover:bg-muted hover:text-foreground'}},defaultVariants:{variant:'default'}})
export function Button({asChild,variant,className,...props}){
  const Comp=asChild?Slot.Root:'button'
  return <Comp data-slot="button" className={twMerge(button({variant}),className)} {...props}/>
}
export function Card({className,...props}){return <article data-slot="card" className={twMerge('overflow-hidden rounded-2xl border border-border bg-card text-card-foreground',className)} {...props}/>}
export function CardContent({className,...props}){return <div data-slot="card-content" className={twMerge('p-3',className)} {...props}/>}
export function Badge({className,...props}){return <span data-slot="badge" className={twMerge('inline-flex rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground',className)} {...props}/>}
export function Input({className,...props}){return <input data-slot="input" className={twMerge('min-w-0 rounded-xl border border-border bg-card px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-primary',className)} {...props}/>}
