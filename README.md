# Wynn Sales Tracker

ระบบติดตามยอดขาย งาน Timeline Forecast และ Cash Flow — แทนแบบบันทึกการประชุมติดตามยอดขายประจำเดือน (Google Sheet)

- **Management** เห็นทุกบริษัท/ทุกงาน, ดูแดชบอร์ดของ Sale Eng. แต่ละคนได้ (ตัวเลือก “ดูมุมมองของ”), ตั้งค่าผู้ใช้และเป้าหมาย
- **Sale Engineer** เห็นเฉพาะงาน ใบเสนอราคา และ Action ที่ตัวเองรับผิดชอบ (บังคับที่ฝั่ง Server)
- ธีมสว่าง / มืด / ตามระบบ · แจ้งเตือนรายคน (งานล่าช้า, ใกล้กำหนด, รับเงิน, ใบเสนอราคาเลยวันคาดปิด, Action Plan, ยอดต่ำกว่าเป้า)
- **ลูกค้า**: เก็บข้อมูลติดต่อ/ประเภทธุรกิจ พร้อม Dashboard วิเคราะห์ (Top 10, ลูกค้าใหม่, สัดส่วน Top 5, ยอดลดลงจากปีก่อน, ยอดรายปี/รายเดือน) — Sale Eng. เห็นเฉพาะลูกค้าที่ตัวเองมีงานหรือใบเสนอราคาด้วย
- **เป้าหมายปีใหม่**: ตั้งค่า → เป้าหมาย → กรอกปีในช่อง “เพิ่ม/ไปปี” แล้วใส่ยอดของแต่ละบริษัท
- **มือถือ**: เมนูด้านล่าง (หน้าหลัก · งาน · ลูกค้า · แจ้งเตือน · เมนูทั้งหมด)

Stack: Next.js 15 (App Router, Server Actions) · Prisma 6 · MySQL 8 · Tailwind 4 + shadcn/ui · Recharts

## ขึ้น Hosting / Production

ดูคู่มือฉบับเต็มที่ [deploy/README.md](deploy/README.md) — ไฟล์ฐานข้อมูล (`deploy/database/*.sql`), ชุด build แบบ standalone (`npm run build:standalone`), PM2, Nginx/HTTPS และ Cron

## ติดตั้ง

```bash
npm install
cp .env.example .env          # แก้ DATABASE_URL, SESSION_SECRET, CRON_SECRET
npx prisma migrate deploy
npx prisma db seed            # นำเข้าข้อมูลจาก data/seed/*.csv (ล้างข้อมูลเดิมทั้งหมด!)
npm run dev                   # http://localhost:3000
```

ผู้ใช้เริ่มต้น (รหัสผ่าน `changeme123` — ระบบบังคับเปลี่ยนเมื่อเข้าครั้งแรก):

| Role | Email |
|---|---|
| Management | `admin@wynn.local` |
| Sale Engineer | `pt@`, `cs@`, `jn@`, `cp@`, `rp@`, `pp@`, `ns@wynn.local` |

### MySQL บนเครื่องนี้ (dev)

ติดตั้งจาก ZIP ที่ `C:\Users\Nombar\mysql` (ไม่ได้ลงเป็น Windows service) — เริ่มเซิร์ฟเวอร์ด้วย:

```powershell
C:\Users\Nombar\mysql\mysql-8.4.9-winx64\bin\mysqld.exe --defaults-file=C:\Users\Nombar\mysql\my.ini --console
```

## แจ้งเตือน

สร้างอัตโนมัติไม่เกินชั่วโมงละครั้งเมื่อมีผู้ใช้เปิดแอป หรือเรียกจาก cron รายวัน:

```bash
curl -X POST -H "x-cron-secret: $CRON_SECRET" http://localhost:3000/api/cron/notifications
```

## ข้อมูลที่นำเข้าจาก Sheet

- แท็บ WYNN / SMOR / SCC / MOTO → งาน (PO) — ยอดรวมตรงกับ Sheet ทุกบริษัท
- แท็บบันทึกประชุม → ผู้รับผิดชอบ สถานะ วันกำหนด (§2), ใบเสนอราคา (§3.1), % ก้าวหน้า (§4), ปัญหา/Action (§5)
- PO ที่ไม่อยู่ในรายการ Order คงค้างของที่ประชุม ถูกนำเข้าเป็น “รับเงินแล้ว”
- Sheet ไม่มี **ต้นทุน** และ **งวดวางบิล** → Margin และ Cash Flow จะแสดงเมื่อกรอกข้อมูลในหน้างาน

## ทดสอบ

```bash
npm test          # Vitest (ต้องมี MySQL ที่ seed แล้ว)
npm run build
```
