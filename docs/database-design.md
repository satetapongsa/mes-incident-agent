# การออกแบบฐานข้อมูล - MES Incident Agent

## 1. ใช้ฐานข้อมูลประเภทอะไร

ระบบใช้ **ฐานข้อมูลเชิงสัมพันธ์ (Relational Database, SQL)** 2 ตัว แบ่งหน้าที่กันชัดเจน

| | Oracle 23ai Free | Supabase (PostgreSQL 15+) |
|---|---|---|
| ประเภท | Relational DBMS (RDBMS) แบบ OLTP | Relational DBMS (PostgreSQL) บน cloud + บริการ Auth |
| รันที่ไหน | Docker container ในเครื่อง (`mia-oracle`) | Cloud ของ Supabase |
| เก็บอะไร | ข้อมูล "โรงงาน": ตั๋ว Remedy, lot, เครื่องจักร, สิทธิ์ operator, ข้อเสนอของ AI, ประวัติ MES | ข้อมูล "คน": บัญชีผู้ใช้, สิทธิ์, แผนก, งาน (task), แชต AI, ประวัติว่าใครทำอะไร |
| ตรรกะธุรกิจ | อยู่ใน **PL/SQL package** (`incident_pkg`, `mes_pkg`, `action_pkg` ...) | อยู่ใน API ของเว็บ + **Row Level Security (RLS)** |
| เหตุผลที่เลือก | Remedy และ Siemens Opcenter ของจริงใช้ Oracle, งานในโรงงานต้องใช้ PL/SQL | ได้ระบบล็อกอินที่ปลอดภัย (bcrypt, session) โดยไม่ต้องเขียนเก็บรหัสผ่านเอง |

ทำไมเป็น **SQL ไม่ใช่ NoSQL**: ข้อมูลมีความสัมพันธ์ชัดเจน (ตั๋ว → บันทึก → ข้อเสนอ → การอนุมัติ) และต้องการ
**ความถูกต้องแบบ ACID** เช่น "อนุมัติแล้วต้องปลด Hold และบันทึก audit พร้อมกัน ถ้าอย่างใดพังต้องย้อนกลับทั้งหมด"

## 2. แนวคิดการออกแบบ (ทำไมออกแบบแบบนี้)

1. **แยกตามความรับผิดชอบ (Separation of concerns)** - Oracle คือ "ระบบเดิมของโรงงาน" ที่เราจำลอง, Supabase คือ
   "ส่วนที่เราเพิ่ม" สำหรับทีมงาน ถ้าวันหนึ่งต่อกับ Remedy/Opcenter ของจริง ก็เปลี่ยนแค่ฝั่ง Oracle ส่วนคนและงานไม่ต้องแก้
2. **เชื่อมกันด้วยรหัสเท่านั้น (loose coupling)** - `tasks.incident_id` = เลขตั๋วใน Oracle, `tasks.action_id` = เลขข้อเสนอ,
   `departments.remedy_group` = ชื่อทีมใน Remedy ไม่มี foreign key ข้ามฐานข้อมูล (ทำไม่ได้และไม่ควรทำ)
3. **Normalization (3NF)** - ข้อมูลแต่ละอย่างเก็บที่เดียว เช่น ชื่อคนอยู่ใน `profiles` ตารางอื่นเก็บแค่ `user_id`
   ตาราง `department_members` เป็นตารางกลางของความสัมพันธ์ many-to-many (คน 1 คนอยู่ได้หลายแผนก)
4. **กฎอยู่ใกล้ข้อมูล** - กติกาสำคัญบังคับในฐานข้อมูล ไม่ใช่แค่หน้าเว็บ เช่น
   - `CHECK` constraint: สถานะตั๋วต้องเป็นค่าที่กำหนด, priority 1-4, ความยาวข้อความ
   - PL/SQL ไม่ยอมให้ `agent` อนุมัติข้อเสนอของตัวเอง, ไม่ execute สิ่งที่ยังไม่ Approved
   - `ENUM` ใน Postgres สำหรับ role และสถานะงาน
5. **ประวัติแก้ไขไม่ได้ (append-only audit)** - `AUDIT_LOG` (Oracle) และ `activity_log` (Supabase) มี trigger ห้าม UPDATE/DELETE
   ตอบคำถาม "ใครทำอะไร เมื่อไหร่" ได้เสมอ (หลัก non-repudiation)
6. **ความปลอดภัยแบบหลายชั้น (defense in depth)** - Supabase เปิด RLS ทุกตาราง: ผู้ใช้ที่ล็อกอินอ่านได้,
   **ไม่มีใครเขียนได้ด้วย key สาธารณะ** การเขียนทั้งหมดผ่าน server ที่ตรวจสิทธิ์ก่อนแล้วใช้ service key
7. **Index ตามการค้นหาจริง** - เช่น `tasks(status)`, `tasks(department_id, status)`, `activity_log(created_at desc)`
   เพราะหน้าเว็บกรองงานตามสถานะ/แผนก และเรียงประวัติจากใหม่ไปเก่า

## 3. แผนภาพความสัมพันธ์ (ER)

```mermaid
erDiagram
    %% Supabase (คนและงาน)
    AUTH_USERS ||--|| PROFILES : "1 บัญชี = 1 โปรไฟล์"
    PROFILES ||--o{ DEPARTMENT_MEMBERS : "อยู่ในแผนก"
    DEPARTMENTS ||--o{ DEPARTMENT_MEMBERS : "มีสมาชิก"
    DEPARTMENTS ||--o{ TASKS : "รับงาน"
    PROFILES ||--o{ TASKS : "เป็นผู้รับงาน"
    PROFILES ||--o{ ACTIVITY_LOG : "ทำรายการ"
    PROFILES ||--o{ CHAT_MESSAGES : "คุยกับ AI"

    %% Oracle (โรงงาน)
    INCIDENTS ||--o{ WORKLOGS : "มีบันทึก"
    INCIDENTS ||--o{ AGENT_RUNS : "AI วิเคราะห์"
    AGENT_RUNS ||--o{ AGENT_STEPS : "แต่ละขั้น"
    INCIDENTS ||--o{ ACTION_REQUESTS : "ข้อเสนอแก้ไข"
    EQUIPMENT ||--o{ LOTS : "lot บนเครื่อง"
    LOTS ||--o{ LOT_HISTORY : "ประวัติ lot"

    TASKS }o..|| INCIDENTS : "incident_id (ข้ามฐานข้อมูล)"
    TASKS }o..|| ACTION_REQUESTS : "action_id (ข้ามฐานข้อมูล)"
```

## 4. ตารางหลักและหน้าที่

**Supabase** (`supabase/migrations/001_init.sql`)

| ตาราง | เก็บอะไร | จุดออกแบบ |
|---|---|---|
| `profiles` | ชื่อ อีเมล สิทธิ์ (operator/engineer/supervisor/admin) | สร้างอัตโนมัติด้วย trigger ตอนสมัคร; บัญชีแรกเป็น admin |
| `departments` | 7 แผนก เช่น MES-APP, DBA, QE | `remedy_group` จับคู่กับทีมที่ AI เลือกตอน triage |
| `department_members` | ใครอยู่แผนกไหน เป็น member หรือ lead | primary key คู่ (แผนก, คน) กันซ้ำ |
| `tasks` | งานที่ AI สร้าง: รออนุมัติ → ต้องทำ → กำลังทำ → เสร็จ | `action_id` unique: 1 ข้อเสนอ = 1 งาน; เก็บ `ai_summary` |
| `activity_log` | ใคร ทำอะไร กับอะไร เมื่อไหร่ | append-only; `detail` เป็น JSONB ยืดหยุ่น |
| `chat_messages` | ประวัติแชตกับผู้ช่วย AI | ผู้ใช้อ่านได้เฉพาะของตัวเอง (RLS), ลบได้ |

**Oracle** (`db/init/02_tables.sql`)

| ตาราง | เก็บอะไร |
|---|---|
| `INCIDENTS`, `WORKLOGS` | ตั๋วแบบ Remedy และบันทึกการทำงาน |
| `EQUIPMENT`, `LOTS`, `LOT_HISTORY`, `USER_ROLES` | ข้อมูล MES แบบ Opcenter |
| `AGENT_RUNS`, `AGENT_STEPS` | ทุกขั้นที่ AI คิดและทำ (ตรวจย้อนหลังได้) |
| `ACTION_REQUESTS` | ข้อเสนอของ AI + สถานะ Pending/Approved/Executed |
| `AUDIT_LOG` | ทุกการเปลี่ยนแปลงใน MES (ก่อน/หลัง) |

## 5. ตัวอย่างข้อมูลไหลผ่านฐานข้อมูล

1. Operator แจ้งปัญหา → `INCIDENTS` (Oracle) สถานะ New
2. AI วิเคราะห์ → `AGENT_RUNS/STEPS`, `WORKLOGS`, `ACTION_REQUESTS` (Pending)
3. AI สร้างงาน → `tasks` (Supabase) สถานะ waiting_approval ให้แผนกที่ triage ได้
4. Engineer กดอนุมัติ → PL/SQL `action_pkg.execute_action` แก้ข้อมูล MES + `AUDIT_LOG` ใน transaction เดียว
5. AI ตรวจซ้ำ → ปิดตั๋ว → `tasks` เป็น done → `activity_log` บันทึกทุกขั้น

## 6. คำถามที่อาจารย์อาจถาม

- **ทำไมไม่ใช้ฐานข้อมูลเดียว?** แยกระบบโรงงาน (ที่ในชีวิตจริงเป็นของ vendor) ออกจากระบบทีมงานของเรา ลดผลกระทบเวลาเปลี่ยน
- **ข้ามฐานข้อมูลแล้วข้อมูลไม่ตรงกันได้ไหม?** ได้ในทางทฤษฎี จึงให้ Oracle เป็นแหล่งความจริง (source of truth) ของตั๋ว;
  งานใน Supabase อัปเดตตามเหตุการณ์ และถ้า Supabase ล่ม ระบบโรงงานยังทำงานต่อได้ (best effort)
- **ป้องกัน SQL injection อย่างไร?** ทุกคำสั่งใช้ parameter (bind variable / PostgREST) ไม่ต่อ string
- **รหัสผ่านเก็บที่ไหน?** Supabase Auth เก็บแบบ hash (bcrypt) ระบบเราไม่เคยเห็นรหัสผ่านจริง
