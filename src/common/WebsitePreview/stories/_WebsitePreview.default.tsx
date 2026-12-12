import { StoryObj } from '@storybook/react';
import React from 'react';
import { WebsitePreview } from '../WebsitePreview';

export type Story = StoryObj<typeof WebsitePreview>;

// A self-contained sample site so stories never hit the network. It carries no editor bridge, so
// the handshake degrades to a plain view-only preview (kept fast via a tiny handshakeTimeoutMs).
const SAMPLE_HTML = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;font-family:system-ui,sans-serif;color:#1f2937}
header{background:#4338ca;color:#fff;padding:48px 24px;text-align:center}
h1{margin:0 0 8px;font-size:28px}main{padding:24px;max-width:720px;margin:0 auto}
.card{border:1px solid #e5e7eb;border-radius:12px;padding:16px;margin-top:16px}</style></head>
<body><header><h1>Baker's Corner</h1><p>Freshly baked every morning</p></header>
<main><h2>Our menu</h2><div class="card">Sourdough, croissants, and seasonal tarts.</div>
<div class="card">Coffee roasted in-house.</div></main></body></html>`;

// A data: frame has an opaque origin, which the bridge deliberately does not trust (any sandboxed frame can post as
// "null"): the preview stays idle and view-only, with no handshake. Right for the plain view-only stories.
export const SAMPLE_EDITOR_URL = `data:text/html;charset=utf-8,${encodeURIComponent(SAMPLE_HTML)}`;

// A blob: URL created here carries this page's origin, so the bridge's strict origin check holds for real: the handshake
// runs (and times out without a bridge, or completes with one) exactly as against the studio.
const blobUrlOf = (html: string) => URL.createObjectURL(new Blob([html], { type: 'text/html' }));

/** The sample site on this page's origin, without a bridge: the handshake runs and degrades to `no-bridge`. */
export const SAMPLE_SAME_ORIGIN_EDITOR_URL = blobUrlOf(SAMPLE_HTML);

// The same site with a stand-in for the editor bridge: it announces itself (`ready`) and reports a selected headline,
// so the handshake completes and the floating selection actions bar shows.
const BRIDGE_SCRIPT = `<script>
var send=function(type,payload){parent.postMessage({source:"rc-website-editor",type:type,payload:payload},"*")};
addEventListener("load",function(){send("ready",{page:"/"});setTimeout(function(){
var r=document.querySelector("h1").getBoundingClientRect();
send("element:select",{meta:{kind:"slot",tag:"h1",classes:[],blockId:"hero-section-00",slotId:"home.hero.title",editType:"text",allowedOps:[],isText:true,text:"Baker's Corner",isImage:false,data:{},attributes:{}},
rect:{top:r.top,left:r.left,width:r.width,height:r.height}})},50)});
</script>`;

export const SAMPLE_BRIDGE_EDITOR_URL = blobUrlOf(SAMPLE_HTML.replace('</body>', `${BRIDGE_SCRIPT}</body>`));

// WebsitePreview fills its (flex) parent — give stories a definite size to render into.
export const renderInBox: Story['render'] = (args) => (
  <div style={{ height: 600, display: 'flex' }}>
    <WebsitePreview {...args} />
  </div>
);
