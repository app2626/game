# เมฆาพันธะ ขั้นที่ 1–2: ลุยบอสด้วยกัน — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** เพื่อน 1–4 คนเข้าห้องเดียวกันผ่านลิงก์ เลือกสาย ลุยลูกน้อง 3 ระลอกแล้วล้มบอสด้วยกันได้จริง ในฉากที่สวยตั้งแต่เวอร์ชันแรก

**Architecture:** กติกาทั้งหมดอยู่ใน `shared/` เป็นโค้ดล้วน (`Sim` = การต่อสู้, `RoomCore` = ห้อง) ไม่ผูกกับเครือข่ายหรือภาพ เซิร์ฟเวอร์ Durable Object และโหมดฝึกในเครื่องใช้ `RoomCore` ตัวเดียวกัน หน้าเกมคุยผ่าน `Link` ซึ่งมี 2 แบบ: WebSocket และในเครื่อง

**Tech Stack:** TypeScript, Three.js, Vite, Cloudflare Workers + Durable Objects, Vitest, Playwright

**Spec:** `docs/superpowers/specs/2026-12-24-xianxia-party-game-design.md`

**วิธีลงมือ:** ทำต่อเนื่องในเซสชันนี้ (ผู้ใช้สั่งให้วางแผนแล้วสร้างต่อเลย)

## Global Constraints

- ปาร์ตี้ 1–4 คน รหัสห้อง 6 ตัว ไม่มีรายชื่อห้องสาธารณะ ห้องว่าง 5 นาทีปิด
- เซิร์ฟเวอร์ตัดสิน HP ดาเมจ คูลดาวน์ และ AI หน้าเกมเสนอแค่ตำแหน่งกับปุ่มที่กด
- รับส่ง 10 ครั้งต่อวินาที หยุดคำนวณเมื่อไม่มีใครลุยด่าน
- วงเตือนของบอสอย่างน้อย 1.2 วินาที มีลวดลายและเสียง ไม่ใช้สีอย่างเดียว
- โหลดครั้งแรกไม่เกิน 15 MB เป้าหมาย 30 fps บนมือถือระดับกลาง ปรับภาพ ต่ำ/กลาง/สูง
- ข้อความไทยทั้งหมด ชื่อเล่น 2–16 ตัวอักษร แสดงเป็นข้อความธรรมดาเสมอ
- ไม่ใช้ชื่อ ภาพ เสียง หรือโลโก้จากเกมต้นแบบ ของภายนอกต้องเป็น CC0 หรือเทียบเท่า และจดใน `CREDITS.md`
- ตัวเลขสาย บอส และความยาก ใช้ตามแบบเกมหัวข้อ 5 และ 6 (ขั้นนี้ทุกคน Lv.1 และเปิดแค่ระดับ 1)

## Review Focus

1. สองคนชุบเพื่อนพร้อมกัน หรือคนชุบล้มกลางทาง: ชุบครั้งเดียว และหยุดนับเมื่อปล่อยมือหรือล้ม → Task 2
2. สลับไปแอปอื่นแล้วกลับมา เบราว์เซอร์มือถือหยุดทำงานไปพักหนึ่ง: ต่อใหม่เองและได้ตัวละครเดิม → Task 3, 7
3. ส่งตำแหน่งแปลก (NaN, วาร์ป, นอกแผนที่) หรือข้อความยาว/ถี่ผิดปกติ: ห้องไม่พังและคนอื่นเล่นต่อได้ → Task 3
4. ทุกคนหลุดกลางด่าน: ด่านไม่ค้างกินโควตา ห้องหยุดคำนวณ → Task 3
5. เครื่องสร้างภาพ WebGL ไม่ได้ หรือโหลดโมเดลไม่สำเร็จ: ขึ้นข้อความไทยพร้อมปุ่มลองใหม่ ไม่ใช่จอดำ → Task 7

## File Structure

| ไฟล์ | หน้าที่ |
|---|---|
| `shared/data.ts` | ตัวเลขสาย สกิล ศัตรู บอส ความยาก |
| `shared/world.ts` | รูปร่างหุบเขา: `pathX(z)`, `clampWalk(x,z)`, จุดเกิด |
| `shared/sim.ts` | `Sim` การต่อสู้หนึ่งรอบ |
| `shared/protocol.ts` | ชนิดข้อความและตัวตรวจ `parseClientMsg` |
| `shared/room.ts` | `RoomCore` ห้องรอ พร้อม หัวห้อง หลุด กลับเข้า |
| `server/worker.ts` | เส้นทาง HTTP/WebSocket และ Durable Object `Room` |
| `tools/build-heroes.mjs` | แปลงโมเดล CC0 เป็นไฟล์เกมขนาดเล็ก |
| `client/src/gfx/*` | ฉาก ตัวละคร อสูร เอฟเฟกต์ |
| `client/src/{main,net,input,hud,audio}.ts` | ลำดับหน้าจอ เครือข่าย ปุ่ม UI เสียง |

## Tasks

### Task 1: ตัวเลขและแผนที่
**Files:** Create `shared/data.ts`, `shared/world.ts`; Test `tests/world.test.ts`
**Produces:** `CLASSES: Record<ClassId, ClassDef>` (`ClassId = 'sword'|'bow'|'fan'`), `BOSS`, `MOBS`, `partyScale(n): number`, `pathX(z): number`, `clampWalk(x, z): [number, number]`, `WAVES`, `ARENA`
- [ ] ทดสอบ: `partyScale(1)===1`, `partyScale(4)===3.4`; จุดบนทางเดินไม่ถูกขยับ; จุดนอกทางถูกดึงกลับเข้าขอบ; ลานบอสรัศมีเต็มเดินได้; NaN กลับเป็นจุดเกิด
- [ ] เขียนโค้ด → `npx vitest run tests/world.test.ts` ผ่าน → commit

### Task 2: การต่อสู้
**Files:** Create `shared/sim.ts`; Test `tests/sim.test.ts`
**Produces:** `class Sim { constructor(o:{players:{id:number,cls:ClassId}[], tier:number, seed:number}); step(dt:number):void; move(id,x,z,r):void; act(id,kind:'atk'|'s1'|'s2'|'s3'|'dodge',r):void; revive(id,on:boolean):void; setAuto(id,on):void; snapshot():Snap; drain():Ev[]; result:null|'win'|'lose' }`
- [ ] ทดสอบ: ดาเมจอยู่ในช่วง ATK×สกิล×0.95–1.05(×1.5 คริ); คูลดาวน์กันกดรัว; หลบ 0.4 วิไม่โดนวงแดง; เตือนบอส ≥1.2 วิ; ช่วงบอส 70%/35%; เล่นคนเดียวฟื้นเอง 1 ครั้ง; ล้มหมดแพ้; ชุบ 3 วิได้ 40% ครั้งเดียวแม้ช่วยสองคน และหยุดเมื่อคนชุบล้ม; วาร์ปถูกตัด; โจมตีไม่โดนเพื่อน; Auto 4 คนเล่นจนจบได้
- [ ] เขียนโค้ด → ผ่าน → รันจำลองเวลาเล่นและปรับตัวเลข → commit

### Task 3: ห้องปาร์ตี้
**Files:** Create `shared/protocol.ts`, `shared/room.ts`; Test `tests/room.test.ts`
**Produces:** `parseClientMsg(raw:string): ClientMsg|null`, `class RoomCore { constructor(o:{send(conn:string,m:ServerMsg):void; close(conn:string,why:string):void; now():number}); open(conn); message(conn,raw:string); drop(conn); tick(); get busy():boolean; get empty():boolean }`
- [ ] ทดสอบ: คนที่ 5 ได้ `full`; เข้าด้วยกุญแจเดิมได้ตัวละครเดิม; หลุดแล้ว Auto เล่นแทน 60 วิแล้วหาย; หัวห้องย้าย; เข้ากลางด่านต้องรอ; เฉพาะหัวห้องเริ่มได้และทุกคนต้องพร้อม; ข้อความขยะ/ยาว/ถี่ไม่ทำห้องพัง; ทุกคนหลุดแล้ว `busy` เป็น false
- [ ] เขียนโค้ด → ผ่าน → commit

### Task 4: เซิร์ฟเวอร์
**Files:** Create `server/worker.ts`, `wrangler.jsonc`; Test `tests/server.e2e.ts`
**Interfaces:** `POST /api/rooms → {code}`, `GET /api/rooms/:code/ws`
- [ ] ทดสอบกับ `wrangler dev` จริง: สร้างห้อง ต่อ 4 คน เริ่ม รับสถานะ ~10/วิ รหัสที่ไม่มีได้ `gone`
- [ ] เขียนโค้ด → ผ่าน → commit

### Task 5: ตัวละคร
**Files:** Create `tools/build-heroes.mjs`, `client/public/heroes/*.glb`, `client/src/gfx/{hero,cloth,toon}.ts`, `CREDITS.md`
- [ ] แปลงโมเดล CC0 (ตัวละครละไม่เกิน 2.5 MB) → ชุดเซียน แขนเสื้อ ผ้าแพร อาวุธ สร้างเอง → ท่าทาง ยืน วิ่ง โจมตี 3 จังหวะ สกิล หลบ ล้ม ชุบ อีโมต → ตรวจจากภาพหน้าจอ → commit

### Task 6: ฉากและอสูร
**Files:** Create `client/src/gfx/{valley,terrace,beasts,fx}.ts`
- [ ] หุบเขาใบไม้แดง แท่นเมฆา พยัคฆ์เถ้าอัคคี ลูกน้อง 3 แบบ วงเตือน สกิล ตัวเลขดาเมจ → ตรวจจากภาพหน้าจอ → commit

### Task 7: หน้าจอเกม
**Files:** Create `client/index.html`, `client/src/{main,net,input,hud,audio}.ts`, `client/src/style.css`
- [ ] ตั้งชื่อ → แท่นเมฆา → สร้าง/เข้าห้อง → ห้องรอ → ต่อสู้ → ผลลัพธ์ จอยและปุ่มสัมผัส คีย์บอร์ดและเมาส์ ต่อใหม่อัตโนมัติ คำเตือนแนวจอและเบราว์เซอร์ในแอป ข้อความผิดพลาดภาษาไทย → commit

### Task 8: ตรวจทั้งระบบ
- [ ] เบราว์เซอร์ 4 หน้าต่างเล่นจนจบบอส รวมหลุดและกลับเข้า; ภาพหน้าจอขนาดมือถือ; วัดขนาดโหลดและจำนวนชิ้นที่วาด; ตรวจโค้ดทั้งหมด → เผยแพร่ตัวอย่างโหมดฝึก → เขียนวิธีเปิดเซิร์ฟเวอร์ใน `README.md` → commit
