/** A picture: --cam x,y,z,lx,ly,lz  --put x,z,yaw,y */
export default async function ({ t, opt, put }) { if (opt.put) await put(...opt.put.split(',').map(Number)); let n = 0; for (const c of opt.cam.split(';')) { await t.evaluate((c) => { window.T.cam = [...c.split(',').map(Number), 60]; }, c); await t.step(20); await t.shot('shot' + n++); } }
