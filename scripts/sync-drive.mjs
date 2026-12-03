import { createSign } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';

const credentials=JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON||'{}');
const folderId=process.env.DRIVE_FOLDER_ID;
const slug=process.env.GALLERY_SLUG;
const title=process.env.GALLERY_TITLE;
if(!credentials.client_email||!credentials.private_key||!folderId||!slug||!title)throw new Error('Faltan GOOGLE_SERVICE_ACCOUNT_JSON, DRIVE_FOLDER_ID, GALLERY_SLUG o GALLERY_TITLE.');
if(!/^[a-zA-Z0-9_-]{8,80}$/.test(slug))throw new Error('GALLERY_SLUG debe ser un identificador aleatorio de 8 a 80 caracteres.');
const b64url=value=>Buffer.from(value).toString('base64url');
const now=Math.floor(Date.now()/1000);
const assertion=`${b64url(JSON.stringify({alg:'RS256',typ:'JWT'}))}.${b64url(JSON.stringify({iss:credentials.client_email,scope:'https://www.googleapis.com/auth/drive.readonly',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600}))}`;
const signer=createSign('RSA-SHA256');signer.update(assertion);
const jwt=`${assertion}.${signer.sign(credentials.private_key,'base64url')}`;
const tokenResponse=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:jwt})});
if(!tokenResponse.ok)throw new Error(`Google OAuth error ${tokenResponse.status}: ${await tokenResponse.text()}`);
const {access_token:token}=await tokenResponse.json();
const headers={authorization:`Bearer ${token}`};
async function api(url){const response=await fetch(url,{headers});if(!response.ok)throw new Error(`Drive API error ${response.status}: ${await response.text()}`);return response.json()}
const params=new URLSearchParams({fields:'nextPageToken,files(id,name,mimeType,size,imageMediaMetadata(width,height))',pageSize:'1000',q:`'${folderId}' in parents and trashed=false`,supportsAllDrives:'true',includeItemsFromAllDrives:'true'});
const photos=[];let pageToken;
do{if(pageToken)params.set('pageToken',pageToken);const page=await api(`https://www.googleapis.com/drive/v3/files?${params}`);for(const file of page.files||[])if(file.mimeType?.startsWith('image/'))photos.push({id:file.id,name:file.name,size:Number(file.size||0),width:file.imageMediaMetadata?.width||0,height:file.imageMediaMetadata?.height||0});pageToken=page.nextPageToken}while(pageToken);
photos.sort((a,b)=>a.name.localeCompare(b.name,'es',{numeric:true,sensitivity:'base'}));
const manifest={name:title,driveFolderUrl:`https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`,photos};
await mkdir('site/galleries',{recursive:true});
await writeFile(`site/galleries/${slug}.json`,JSON.stringify(manifest));
console.log(`Galería ${title}: ${photos.length} fotografías listadas.`);
