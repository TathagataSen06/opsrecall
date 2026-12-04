const origin = Date.UTC(2026,11,2);
export const dayStart = stamp => Math.floor(stamp / 1440) * 1440;
export const dateISO = stamp => new Date(origin + stamp*60000).toISOString().slice(0,10);
export const clock = stamp => new Date(origin + stamp*60000).toISOString().slice(11,16);
export const localInput = stamp => dateISO(stamp)+'T'+clock(stamp);
export const stampLabel = stamp => dateISO(stamp)+' '+clock(stamp);
export const nowUTC = () => Math.floor((Date.now()-origin)/60000);
export const todayUTC = () => dayStart(nowUTC());
export function fromInput(s) {
 if(!/^\d{4}-\d{2}-\d{2}T\d\d:\d\d$/.test(s))throw Error('Enter a UTC date and time.');
 const stamp=(Date.parse(s+':00Z')-origin)/60000;
 if(!Number.isSafeInteger(stamp) || localInput(stamp)!==s)throw Error('Invalid UTC date or time.');
 return stamp;
}
const months=['january','february','march','april','may','june','july','august','september','october','november','december'];
export function dateIn(text,reference=todayUTC()){
 const rel=text.match(/\b(yesterday|today|tomorrow)\b/i);
 if(rel)return dayStart(reference)+({yesterday:-1440,today:0,tomorrow:1440}[rel[1].toLowerCase()]);
 const iso=text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
 if(iso)return fromInput(iso[1]+'T00:00');
 const named=text.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3,9})(?:\s+(\d{4}))?\b/i);
 const reverse=text.match(/\b([a-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/i);
 const parts=named&&months.some(m=>m.startsWith(named[2].toLowerCase()))?[named[1],named[2],named[3]]:reverse?[reverse[2],reverse[1],reverse[3]]:null;
 if(!parts)return null;
 const idx=months.findIndex(m=>m.startsWith(parts[1].toLowerCase()));if(idx<0)return null;
 return fromInput((parts[2]||dateISO(reference).slice(0,4))+'-'+String(idx+1).padStart(2,'0')+'-'+parts[0].padStart(2,'0')+'T00:00');
}
