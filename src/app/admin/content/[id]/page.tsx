import { notFound } from 'next/navigation';
import { staffContext } from '@/lib/staff';
import { ContentEditor } from '@/components/content-editor';
export default async function ContentItem({params}:{params:Promise<{id:string}>}){const ctx=await staffContext(['admin']);if(!ctx)notFound();const {data:a}=await ctx.admin.from('activities').select('*').eq('id',(await params).id).maybeSingle();if(!a)notFound();return <><span className="eyebrow">{a.route.replaceAll('_',' ')} · week {a.week}</span><h1>{a.title}</h1><ContentEditor activity={a}/></>}
