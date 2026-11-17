"""CivicAI Seed Script: Generates 800 realistic synthetic complaints across Dehradun.

Includes:
- 12 Wards, 8 Departments, Admins, Officers, Workers, Citizens
- 6-month historical span with Himalayan monsoon spike (July-September)
- Spatial clustering in Paltan Bazaar, Rajpur Road, Jakhan, Prem Nagar
- Synthetic before/after photos generated via Pillow
- All records flagged is_synthetic=True
"""

from __future__ import annotations

import asyncio
import json
import os
import random
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

# Add project root to path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))

from PIL import Image, ImageDraw, ImageFont
from sqlalchemy import select
from app.core.database import get_engine, Base, get_session_factory
from app.core.security import hash_password
from app.models.tenant import Tenant
from app.models.department import Department, SLARule
from app.models.ward import Ward
from app.models.user import User
from app.models.complaint import Complaint, ComplaintMedia, ComplaintEvent
from app.models.enums import ComplaintStatus, Priority, UserRole, ComplaintCategory

# Constants for synthetic data
DEHRADUN_CENTER_LAT = 30.3165
DEHRADUN_CENTER_LNG = 78.0322

CLUSTERS = [
    {"name": "Paltan Bazaar", "lat": 30.3235, "lng": 78.0380, "cat": "garbage_dump", "weight": 2.5},
    {"name": "Rajpur Road", "lat": 30.3450, "lng": 78.0620, "cat": "pothole", "weight": 2.0},
    {"name": "Prem Nagar", "lat": 30.3340, "lng": 77.9620, "cat": "water_leakage", "weight": 1.8},
    {"name": "Jakhan", "lat": 30.3680, "lng": 78.0710, "cat": "street_light", "weight": 1.5},
    {"name": "Ballupur Chowk", "lat": 30.3390, "lng": 78.0190, "cat": "traffic_hazard", "weight": 1.2},
    {"name": "Clock Tower", "lat": 30.3244, "lng": 78.0415, "cat": "garbage_dump", "weight": 2.0},
]

COMPLAINT_TITLES = {
    "pothole": [
        "Deep hazardous pothole near intersection",
        "Multiple cave-ins on main transit road",
        "Large asphalt crater damaging two-wheelers",
        "Sunken manhole cover causing traffic bottleneck",
    ],
    "garbage_dump": [
        "Overflowing community waste container",
        "Illegal solid waste dumping along curb",
        "Uncollected commercial vegetable market refuse",
        "Foul odor from uncleared garbage heap",
    ],
    "street_light": [
        "Dark stretch of 4 non-functional streetlights",
        "Flickering sodium vapor pole light",
        "Exposed hanging electric cable on lighting pole",
        "Total blackout on neighborhood feeder lane",
    ],
    "water_leakage": [
        "Underground main water pipeline burst",
        "Continuous drinking water runoff flooding lane",
        "Submerged street due to broken distribution valve",
        "Contaminated muddy water flowing from municipal tap",
    ],
    "sewage_overflow": [
        "Blocked sewer line spilling onto sidewalk",
        "Open overflowing drain near school entrance",
        "Storm drain choked with plastic refuse",
        "Stagnant septic backup in residential lane",
    ],
    "stray_animals": [
        "Aggressive pack of stray dogs near market",
        "Injured cow obstructing highway traffic",
        "Stray cattle feeding on roadside plastics",
    ],
    "traffic_hazard": [
        "Damaged central divider barricade",
        "Missing road sign causing blind turn collisions",
        "Illegal commercial vehicle parking choking roadway",
    ],
    "other": [
        "Overhanging tree branch ready to fall",
        "Public park bench and play equipment broken",
        "Illegal commercial banner obstructing signal view",
    ],
}


def create_placeholder_images(upload_dir: Path) -> tuple[str, str]:
    """Generate two synthetic demo images: before and after."""
    synthetic_dir = upload_dir / "synthetic"
    synthetic_dir.mkdir(parents=True, exist_ok=True)

    before_path = synthetic_dir / "sample_before.jpg"
    after_path = synthetic_dir / "sample_after.jpg"

    if not before_path.exists():
        img_b = Image.new("RGB", (640, 480), color=(180, 80, 60))
        d_b = ImageDraw.Draw(img_b)
        d_b.rectangle([(80, 120), (560, 360)], fill=(70, 70, 75))
        d_b.ellipse([(200, 180), (440, 300)], fill=(30, 30, 30))
        d_b.text((220, 230), "DAMAGED INFRASTRUCTURE (BEFORE)", fill=(255, 255, 255))
        img_b.save(before_path, "JPEG", quality=85)

    if not after_path.exists():
        img_a = Image.new("RGB", (640, 480), color=(60, 140, 90))
        d_a = ImageDraw.Draw(img_a)
        d_a.rectangle([(80, 120), (560, 360)], fill=(40, 45, 50))
        d_a.line([(80, 240), (560, 240)], fill=(250, 200, 20), width=6)
        d_a.text((220, 230), "RESOLVED & REPAIRED (AFTER)", fill=(255, 255, 255))
        img_a.save(after_path, "JPEG", quality=85)

    return "/uploads/synthetic/sample_before.jpg", "/uploads/synthetic/sample_after.jpg"


async def seed():
    """Main seed routine."""
    print("🚀 Initializing CivicAI Database Seeder...")
    engine = get_engine()

    # Recreate tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    upload_dir = Path("backend/uploads")
    upload_dir.mkdir(parents=True, exist_ok=True)
    before_url, after_url = create_placeholder_images(upload_dir)

    session_factory = get_session_factory()
    async with session_factory() as session:
        # 1. Tenant
        tenant = Tenant(
            name="Dehradun Municipal Corporation",
            slug="dehradun",
            city_boundary="{}",
        )
        session.add(tenant)
        await session.flush()

        # 2. Departments
        dept_data = [
            ("pw-roads", "Public Works - Roads", "potholes, roads, walkways, dividers"),
            ("san-waste", "Sanitation & Solid Waste", "garbage, street cleaning, dumpsters"),
            ("elec-light", "Electrical & Street Lighting", "street lights, pole fixtures, cables"),
            ("jal-water", "Water Supply & Jal Sansthan", "pipeline leaks, water supply, sewage"),
            ("vet-animal", "Veterinary & Animal Control", "stray cattle, dog menace, animal health"),
            ("hort-park", "Horticulture & Green Spaces", "parks, fallen trees, gardens"),
            ("tp-enc", "Town Planning & Encroachment", "illegal hoardings, pathway encroachments"),
            ("hlth-vec", "Public Health & Vector Control", "fogging, dengue prevention, spray"),
        ]
        dept_objs = []
        for slug, name, desc in dept_data:
            d = Department(
                tenant_id=tenant.id,
                name=name,
                slug=slug,
                description=desc,
            )
            session.add(d)
            dept_objs.append(d)
        await session.flush()

        # Department map
        dept_map = {
            "pothole": dept_objs[0],
            "traffic_hazard": dept_objs[0],
            "garbage_dump": dept_objs[1],
            "street_light": dept_objs[2],
            "water_leakage": dept_objs[3],
            "sewage_overflow": dept_objs[3],
            "stray_animals": dept_objs[4],
            "other": dept_objs[5],
        }

        # 3. 12 Wards
        ward_names = [
            "Paltan Bazaar", "Rajpur Road", "Jakhan", "Prem Nagar",
            "Clock Tower", "Ballupur", "Clement Town", "Dalanwala",
            "Karanpur", "Nehru Colony", "Race Course", "Patel Nagar",
        ]
        ward_objs = []
        for i, wname in enumerate(ward_names, start=1):
            w = Ward(
                tenant_id=tenant.id,
                name=wname,
                code=f"WRD-{i:02d}",
                population=random.randint(15000, 45000),
                area_sqkm=round(random.uniform(2.5, 6.0), 2),
            )
            session.add(w)
            ward_objs.append(w)
        await session.flush()

        # 4. Users
        password_hash = hash_password("password123")

        # Admin
        admin = User(
            tenant_id=tenant.id,
            email="admin@civicai.gov.in",
            password_hash=password_hash,
            full_name="Municipal Commissioner Vikram Rawat",
            role=UserRole.ADMIN,
            is_active=True,
        )
        session.add(admin)

        # Officers
        officers = []
        for d in dept_objs:
            off = User(
                tenant_id=tenant.id,
                email=f"officer.{d.slug}@civicai.gov.in",
                password_hash=password_hash,
                full_name=f"Officer {d.name.split(' ')[0]}",
                role=UserRole.OFFICER,
                department_id=d.id,
                is_active=True,
            )
            session.add(off)
            officers.append(off)

        # Generic officer demo alias
        demo_officer = User(
            tenant_id=tenant.id,
            email="officer@civicai.gov.in",
            password_hash=password_hash,
            full_name="Nodal Officer Rajesh Sharma",
            role=UserRole.OFFICER,
            department_id=dept_objs[0].id,
            is_active=True,
        )
        session.add(demo_officer)

        # Field Workers
        workers = []
        for i in range(1, 7):
            wkr = User(
                tenant_id=tenant.id,
                email=f"worker.ward{i}@civicai.gov.in",
                password_hash=password_hash,
                full_name=f"Field Operative Amit #{i}",
                role=UserRole.FIELD_WORKER,
                ward_id=ward_objs[i - 1].id,
                is_active=True,
            )
            session.add(wkr)
            workers.append(wkr)

        # Generic worker demo alias
        demo_worker = User(
            tenant_id=tenant.id,
            email="worker@civicai.gov.in",
            password_hash=password_hash,
            full_name="Field Operative Suresh",
            role=UserRole.FIELD_WORKER,
            ward_id=ward_objs[0].id,
            is_active=True,
        )
        session.add(demo_worker)

        # Citizens
        demo_citizen = User(
            tenant_id=tenant.id,
            email="citizen@civicai.gov.in",
            password_hash=password_hash,
            full_name="Pooja Verma",
            role=UserRole.CITIZEN,
            civic_points=45,
            is_active=True,
        )
        session.add(demo_citizen)

        citizens = [demo_citizen]
        for i in range(1, 20):
            c = User(
                tenant_id=tenant.id,
                email=f"citizen{i}@example.com",
                password_hash=password_hash,
                full_name=f"Citizen Resident {i}",
                role=UserRole.CITIZEN,
                civic_points=random.randint(10, 80),
                is_active=True,
            )
            session.add(c)
            citizens.append(c)

        await session.flush()

        # 5. Generate 800 Complaints over past 180 days
        print("🌱 Seeding 800 historical grievances with monsoon weighting...")
        now = datetime.now(timezone.utc)

        categories = list(COMPLAINT_TITLES.keys())
        complaints_to_insert = []

        for i in range(1, 801):
            # Pick age in days
            # Weight July-September higher (approx 60-120 days ago) for monsoon spike
            is_monsoon_spike = random.random() < 0.45
            if is_monsoon_spike:
                days_ago = random.randint(50, 110)
            else:
                days_ago = random.randint(1, 180)

            created_time = now - timedelta(days=days_ago, hours=random.randint(1, 23), minutes=random.randint(1, 59))

            # Pick cluster or random location
            if random.random() < 0.65:
                cluster = random.choice(CLUSTERS)
                lat = cluster["lat"] + random.gauss(0, 0.004)
                lng = cluster["lng"] + random.gauss(0, 0.004)
                category = cluster["cat"] if random.random() < 0.7 else random.choice(categories)
            else:
                lat = DEHRADUN_CENTER_LAT + random.gauss(0, 0.025)
                lng = DEHRADUN_CENTER_LNG + random.gauss(0, 0.025)
                category = random.choice(categories)

            title = random.choice(COMPLAINT_TITLES.get(category, ["Public grievance reported"]))

            # Priority
            pri_rand = random.random()
            if pri_rand < 0.08:
                priority = Priority.CRITICAL
                score = random.randint(85, 98)
            elif pri_rand < 0.28:
                priority = Priority.HIGH
                score = random.randint(65, 84)
            elif pri_rand < 0.80:
                priority = Priority.MEDIUM
                score = random.randint(40, 64)
            else:
                priority = Priority.LOW
                score = random.randint(15, 39)

            # Status logic based on age
            sla_hours = 24 if priority in (Priority.CRITICAL, Priority.HIGH) else 48
            sla_deadline = created_time + timedelta(hours=sla_hours)

            if days_ago > 30:
                # older than 30 days are mostly resolved
                if random.random() < 0.92:
                    status = ComplaintStatus.RESOLVED
                    resolved_time = created_time + timedelta(hours=random.randint(12, 44))
                    is_breached = False
                    rating = random.choice([4, 5, 5, 5, 3])
                else:
                    status = ComplaintStatus.IN_PROGRESS
                    resolved_time = None
                    is_breached = True
                    rating = None
            elif days_ago > 4:
                # 4-30 days ago
                if random.random() < 0.75:
                    status = ComplaintStatus.RESOLVED
                    resolved_time = created_time + timedelta(hours=random.randint(16, 42))
                    is_breached = False
                    rating = random.choice([4, 5, 4, 5])
                elif random.random() < 0.60:
                    status = ComplaintStatus.IN_PROGRESS
                    resolved_time = None
                    is_breached = True
                    rating = None
                else:
                    status = ComplaintStatus.ASSIGNED
                    resolved_time = None
                    is_breached = created_time < (now - timedelta(hours=sla_hours))
                    rating = None
            else:
                # very recent (1-3 days)
                rand_s = random.random()
                if rand_s < 0.35:
                    status = ComplaintStatus.SUBMITTED
                elif rand_s < 0.70:
                    status = ComplaintStatus.IN_PROGRESS
                else:
                    status = ComplaintStatus.RESOLVED
                resolved_time = created_time + timedelta(hours=14) if status == ComplaintStatus.RESOLVED else None
                is_breached = False if status == ComplaintStatus.RESOLVED else (now > sla_deadline)
                rating = 5 if status == ComplaintStatus.RESOLVED else None

            ward = random.choice(ward_objs)
            dept = dept_map.get(category, dept_objs[0])
            citizen = random.choice(citizens)
            worker = random.choice(workers)

            tracking_id = f"CVC-2026-{100000 + i}"

            c = Complaint(
                tenant_id=tenant.id,
                tracking_id=tracking_id,
                citizen_id=citizen.id,
                is_anonymous=random.random() < 0.15,
                title=title,
                description=f"{title}. Observed at local sector roadway in {ward.name}. Requires prompt attention.",
                category=category,
                status=status,
                priority=priority,
                priority_score=score,
                latitude=round(lat, 6),
                longitude=round(lng, 6),
                address=f"Near Landmark, {ward.name}, Dehradun",
                ward_id=ward.id,
                department_id=dept.id,
                assigned_to_id=worker.id if status != ComplaintStatus.SUBMITTED else None,
                sla_deadline=sla_deadline,
                is_sla_breached=is_breached,
                escalation_level="L2" if is_breached else None,
                ai_category=category,
                ai_confidence=round(random.uniform(0.78, 0.98), 2),
                ai_priority=priority,
                ai_priority_reasons=json.dumps(["Spatial cluster detected", "High traffic roadway corridor"]),
                needs_human_review=False,
                citizen_rating=rating,
                citizen_feedback="Thank you municipal team for the swift redressal!" if rating and rating >= 4 else None,
                source="pwa" if random.random() < 0.6 else "web",
                language="en" if random.random() < 0.7 else "hi",
                is_synthetic=True,
                created_at=created_time,
                updated_at=created_time + timedelta(hours=2),
                resolved_at=resolved_time,
            )
            session.add(c)
            complaints_to_insert.append((c, created_time, status, resolved_time))

        await session.flush()

        # Attach events & media to complaints
        print("📸 Attaching media and audit events to seeded grievances...")
        for c, created_time, status, resolved_time in complaints_to_insert:
            # 1. Created Event
            ev1 = ComplaintEvent(
                complaint_id=c.id,
                event_type="status_change",
                old_value=None,
                new_value="submitted",
                description="Complaint registered via CivicAI mobile portal",
                created_at=created_time,
            )
            session.add(ev1)

            # 2. Before photo
            m1 = ComplaintMedia(
                complaint_id=c.id,
                file_path=before_url,
                file_name="damage_photo.jpg",
                file_size=145000,
                mime_type="image/jpeg",
                media_type="before",
                image_hash="a1b2c3d4e5f60718",
                order=0,
                created_at=created_time,
            )
            session.add(m1)

            if status in (ComplaintStatus.IN_PROGRESS, ComplaintStatus.RESOLVED):
                ev2 = ComplaintEvent(
                    complaint_id=c.id,
                    event_type="assignment",
                    old_value=None,
                    new_value=f"worker-{c.assigned_to_id}",
                    description="Field operative dispatched to location",
                    created_at=created_time + timedelta(minutes=45),
                )
                session.add(ev2)

            if status == ComplaintStatus.RESOLVED and resolved_time:
                ev3 = ComplaintEvent(
                    complaint_id=c.id,
                    event_type="status_change",
                    old_value="in_progress",
                    new_value="resolved",
                    description="Work verified and photographic resolution attached",
                    created_at=resolved_time,
                )
                session.add(ev3)

                m2 = ComplaintMedia(
                    complaint_id=c.id,
                    file_path=after_url,
                    file_name="resolution_proof.jpg",
                    file_size=162000,
                    mime_type="image/jpeg",
                    media_type="after",
                    image_hash="f6e5d4c3b2a18091",
                    order=1,
                    created_at=resolved_time,
                )
                session.add(m2)

        await session.commit()

    print("\n" + "=" * 65)
    print("✨ CIVICAI DEHRADUN SEED COMPLETE! 800 GRIEVANCES SEEDED.")
    print("=" * 65)
    print("DEMO CREDENTIALS (ALL PASSWORDS: password123):")
    print("  • City Admin:    admin@civicai.gov.in")
    print("  • Dept Officer:  officer@civicai.gov.in")
    print("  • Field Worker:  worker@civicai.gov.in")
    print("  • Citizen:       citizen@civicai.gov.in")
    print("=" * 65 + "\n")


if __name__ == "__main__":
    asyncio.run(seed())
