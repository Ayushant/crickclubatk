'use client';
import { useEffect,useState } from 'react';
type Post={id:string;title:string;summary:string;category:string;language:string;source_name:string;source_url:string;rights_label:string;published_at:string};
export default function ExploreFeed(){
  const [category,setCategory]=useState('all');const [page,setPage]=useState(1);const [retry,setRetry]=useState(0);const [posts,setPosts]=useState<Post[]>([]);const [hasMore,setHasMore]=useState(false);const [loading,setLoading]=useState(true);const [error,setError]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    const id=window.setTimeout(async()=>{
      setLoading(true);setError('');
      try{const params=new URLSearchParams({page:String(page)});if(category!=='all')params.set('category',category);const response=await fetch(`/api/v1/explore/feed?${params}`,{signal:controller.signal,cache:'no-store'});const result=await response.json();if(!response.ok)throw new Error(result.error||'Could not load Explore.');setPosts(result.posts);setHasMore(result.hasMore);}catch(cause){if(!controller.signal.aborted)setError(cause instanceof Error?cause.message:'Could not load Explore.');}finally{if(!controller.signal.aborted)setLoading(false);}
    },0);
    return()=>{window.clearTimeout(id);controller.abort();};
  },[page,category,retry]);
  return <section aria-label="Explore feed"><div className="explore-filter"><label>Category<select value={category} onChange={event=>{setCategory(event.target.value);setPage(1);}}><option value="all">All</option><option value="news">News</option><option value="learn">Learn</option><option value="watch">Watch</option><option value="community">Community</option></select></label></div>{loading?<p role="status">Loading reviewed posts…</p>:error?<div role="alert" className="v1-panel"><p>{error}</p><button className="v1-action" onClick={()=>setRetry(value=>value+1)}>Try again</button></div>:posts.length?<><div className="explore-list">{posts.map(post=><article className="v1-panel" key={post.id}><p className="v1-kicker">{post.category} · {post.language==='hi'?'Hindi':'English'}</p><h2>{post.title}</h2><p>{post.summary}</p><p className="explore-source">{post.source_name} · {post.rights_label}</p><a className="v1-link" href={post.source_url} target="_blank" rel="noopener noreferrer">Open original source</a></article>)}</div><nav className="explore-pager" aria-label="Feed pages"><button disabled={page===1} onClick={()=>setPage(value=>value-1)}>Previous</button><span>Page {page}</span><button disabled={!hasMore} onClick={()=>setPage(value=>value+1)}>Next</button></nav></>:<div className="v1-panel"><h2>No reviewed posts yet</h2><p>Explore will show a post only after its source, rights and editorial approval are recorded. The six tools are available from the Tools tab.</p></div>}</section>;
}
