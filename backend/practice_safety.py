"""Who should leave each practice out, how to make it gentler, and when to stop.

One entry for every live practice. ``safety_note`` on the practice stays the one
line everyone sees; this is the page behind it.

Where it comes from: published safety reviews, case reports and public health
guidance, listed in SOURCES. Most of it was written about tai chi, yoga,
meditation or everyday exercise. Very little studies these exact practices, so
these lines borrow from the closest thing that has been studied, and lean
towards caution. No doctor or qigong teacher has reviewed them yet. Say so
rather than imply otherwise.

The words "ask your doctor first" are used where the answer depends on the
person. This file never decides that for them.
"""

from __future__ import annotations

from typing import Iterable, List

SOURCES = {
    "bdj": ("The safety of Baduanjin exercise: a systematic review (Fang and others, 2021)", "https://doi.org/10.1155/2021/8867098"),
    "taichi": ("The safety of tai chi: a meta-analysis of 24 trials (Cui and others, 2019)", "https://doi.org/10.1016/j.cct.2019.06.004"),
    "qigong": ("Qigong: what you need to know (US National Center for Complementary and Integrative Health)", "https://www.nccih.nih.gov/health/qigong-what-you-need-to-know"),
    "psychosis": ("Qigong-induced mental disorders: a review (Ng, 1999)", "https://doi.org/10.1046/j.1440-1614.1999.00536.x"),
    "meditation": ("Adverse events in meditation practices: a systematic review (Farias and others, 2020)", "https://doi.org/10.1111/acps.13225"),
    "meditation_us": ("Meditation-related adverse effects in the United States (Goldberg and others, 2021)", "https://doi.org/10.1080/10503307.2021.1933646"),
    "relaxation": ("Relaxation techniques: what you need to know (US National Center for Complementary and Integrative Health)", "https://www.nccih.nih.gov/health/relaxation-techniques-what-you-need-to-know"),
    "eye_pressure": ("Eye pressure during four head-down yoga positions (Jasien and others, 2015)", "https://doi.org/10.1371/journal.pone.0144505"),
    "glaucoma": ("Exercise and glaucoma (Glaucoma Research Foundation)", "https://glaucoma.org/exercise-diet-and-other-lifestyle-changes-for-people-living-with-glaucoma/"),
    "angle": ("Angle-closure glaucoma (MSD Manual)", "https://www.msdmanuals.com/professional/eye-disorders/glaucoma/angle-closure-glaucoma"),
    "bones": ("How to exercise safely for bones (Royal Osteoporosis Society)", "https://theros.org.uk/information-and-support/exercise/how-to-exercise-safely-for-bones/"),
    "spine": ("Soft tissue and bony injuries attributed to yoga (Lee and others, 2019)", "https://doi.org/10.1016/j.mayocp.2018.09.024"),
    "yoga": ("Adverse events associated with yoga: a systematic review (Cramer and others, 2013)", "https://doi.org/10.1371/journal.pone.0075515"),
    "blood_pressure": ("Exercise for blood pressure (British Heart Foundation)", "https://www.bhf.org.uk/informationsupport/heart-matters-magazine/activity/exercise-for-blood-pressure"),
    "vertigo": ("Vertigo (NHS)", "https://www.nhs.uk/conditions/vertigo/"),
    "pregnancy": ("Activity in pregnancy (Oxford University Hospitals, NHS)", "https://www.ouh.nhs.uk/media/pnohv1tv/112523activity.pdf"),
    "jaw": ("Jaw joint disorders (US National Institute of Dental and Craniofacial Research)", "https://www.nidcr.nih.gov/health-info/tmd"),
    "low_sugar": ("Fasting safely with diabetes (US National Institute of Diabetes and Digestive and Kidney Diseases)", "https://www.niddk.nih.gov/health-information/professionals/diabetes-discoveries-practice/fasting-safely-with-diabetes"),
}

# Shown with every practice.
STOP = (
    "Stop and sit down if you feel dizzy, faint, sick, very short of breath, or have new or sharp pain. "
    "Call your local emergency number for chest pain, fainting, or sudden weakness, numbness, double vision or trouble speaking."
)
STOP_MIND = (
    "Stop if you feel panicky, unreal, cut off from yourself, or flooded by memories. Open your eyes, look around "
    "and move. If it doesn't settle, or it comes back, talk to a doctor or a mental health professional."
)

# Lines several practices share. Written once, so a course day that uses four
# practices shows each line once.
UNWELL_HEART = "Ask your doctor first if you have a heart or lung condition, blood pressure that isn't under control, or a history of fainting."
PREGNANT = "If you are pregnant, ask your midwife or doctor first. Nobody has studied whether qigong is safe in pregnancy."
MIND = "Ask a doctor or mental health professional first if you have ever had psychosis, bipolar disorder, dissociation, severe trauma or panic attacks, or have epilepsy."
BONES = "Ask your doctor or physiotherapist first if you have osteoporosis, a past spine fracture, a disc problem, or a recent operation or injury."
BALANCE = "If your balance is poor, stand beside a wall or a heavy chair, or do it sitting down."
NO_HOLDING = "Breathe normally the whole time. Never hold the breath."
SHORTER = "Shorter is fine. Open the eyes, move or stop whenever you like."
NATURAL = "If slowing the breath feels tight or makes you light-headed, let it go back to normal."


def _p(ask_first: List[str], gentler: List[str], stop: List[str], sources: List[str], teacher: bool = False) -> dict:
    return {
        "ask_first": ask_first,
        "gentler": gentler,
        "stop": [*stop, STOP],
        "sources": [{"title": SOURCES[s][0], "url": SOURCES[s][1]} for s in sources],
        "teacher_only": teacher,
    }


_BREATH = dict(
    ask_first=[UNWELL_HEART, PREGNANT, MIND],
    gentler=[NATURAL, "Do it sitting in a chair or propped up, never in water or while driving."],
    stop=[STOP_MIND],
    sources=["relaxation", "qigong"],
)
_STILL = dict(
    ask_first=[MIND],
    gentler=[SHORTER, "Keep the eyes half open if closing them feels uneasy."],
    stop=[STOP_MIND],
    sources=["meditation", "meditation_us", "relaxation"],
)
_WALK = [
    "Not near traffic, on stairs, or on uneven or slippery ground.",
    "Keep the eyes open and the phone away. Turn the voice down enough to hear what is around you.",
]

PRACTICE_SAFETY = {
    # ---------------- Movement ----------------
    "daoyin": _p(
        [BONES, UNWELL_HEART, "Leave out the forward fold if you have glaucoma, vertigo, or a new hip that you were told not to bend.", PREGNANT],
        [
            "Fold from the hips with a long back and soft knees, hands on the thighs or a chair. You never need to reach the floor.",
            "Turn the neck side to side instead of rolling it, and only as far as is easy.",
            BALANCE,
        ],
        [],
        ["bones", "spine", "eye_pressure", "vertigo", "yoga", "pregnancy"],
    ),
    "ba-duan-jin": _p(
        [
            BONES,
            UNWELL_HEART,
            "Leave out movements 5 and 6 if you have glaucoma, vertigo, or a new hip that you were told not to bend. Both put the head low.",
            PREGNANT,
        ],
        [
            "Movements 2, 5 and 7 load the legs. Stand higher, or sit on a chair for them.",
            "In 5 and 6 keep the head above the heart and the back long. Hands to the thighs is enough.",
            "In 8, lower the heels softly instead of dropping them, and hold on to something.",
            NO_HOLDING,
        ],
        ["Stop a movement that hurts the knees, back or neck, and leave it out next time."],
        ["bdj", "bones", "spine", "eye_pressure", "blood_pressure", "vertigo", "pregnancy"],
    ),
    "wu-qin-xi": _p(
        [BONES, UNWELL_HEART, PREGNANT],
        [
            "Do the crane beside a wall and keep the toes of the lifted foot on the floor.",
            "Twist gently in the deer. It should feel smooth, never like a stretch to the end.",
            "Take the monkey slowly if quick movement makes you dizzy.",
        ],
        [],
        ["bones", "spine", "taichi", "vertigo", "pregnancy"],
    ),
    "meridian-qigong": _p(
        [BONES, UNWELL_HEART, PREGNANT],
        [NO_HOLDING, BALANCE, "Keep the head above the heart and the knees soft."],
        [],
        ["taichi", "qigong", "bones", "blood_pressure"],
    ),
    # ---------------- Standing ----------------
    "zhan-zhuang": _p(
        [
            UNWELL_HEART,
            "Ask first if you take tablets for blood pressure, or feel faint when you stand for long. Standing still can bring it on.",
            PREGNANT,
        ],
        [
            "Start with one or two minutes. Add a minute a week, not a minute a day.",
            "Lower the arms, or stand higher, before anything shakes hard. Light trembling is common. Hard shaking means it is time to rest.",
            "Have a chair behind you. Shift your weight, and walk around for a moment at the end.",
            NO_HOLDING,
        ],
        ["Stop at the first sign of faintness, even if the time isn't up. Sit or lie down until it passes."],
        ["blood_pressure", "taichi", "qigong"],
    ),
    "otg-standing-in-transit": _p(
        ["Sit down instead if you are pregnant, feel faint when standing, or have poor balance."],
        ["Hold a rail on anything that moves. Eyes open."],
        [],
        ["pregnancy", "taichi"],
    ),
    # ---------------- Breath ----------------
    "shun-hu-xi": _p(**_BREATH),
    "abdominal-breathing": _p(**_BREATH),
    "long-breath": _p(**_BREATH),
    "dantian-breathing": _p(**_BREATH),
    "micro-dantian-breaths": _p(
        ["Leave it out if paying attention to your breath tends to bring on panic."],
        [NATURAL, "Never while driving, and never in water."],
        [],
        ["relaxation"],
    ),
    # ---------------- Stillness and inner work ----------------
    "jinggong": _p(**_STILL),
    "deep-body-awareness": _p(
        [MIND],
        [
            SHORTER,
            "Keep the attention on the hands or feet, or on sounds in the room, if the rest of the body feels like too much.",
            "Later in pregnancy, sit or lie on your side instead of flat on your back.",
        ],
        [STOP_MIND],
        ["meditation", "meditation_us", "relaxation", "pregnancy"],
    ),
    "three-treasures": _p(
        [MIND, PREGNANT],
        [SHORTER, NO_HOLDING],
        [STOP_MIND],
        ["meditation", "psychosis", "relaxation"],
    ),
    "extended-sitting": _p(
        [MIND, "Find a teacher you can talk to before sitting for more than half an hour a day."],
        [
            "Add about five minutes a month. Go back to a shorter time whenever you want to.",
            "Change your posture as often as you need. Stand up slowly at the end.",
        ],
        [STOP_MIND, "Stop for some weeks if you are sleeping badly, or feel wound up or flat between sittings."],
        ["meditation", "meditation_us", "psychosis"],
    ),
    "microcosmic-orbit": _p(
        [
            "Don't take this up if you have ever had psychosis, bipolar disorder, dissociation, or a seizure.",
            "For everyone else: learn it from an experienced teacher who can see how you are doing.",
        ],
        ["Plain sitting and dantian breathing are here instead."],
        [STOP_MIND, "If you already practise it: stop if you get lasting head pressure, sleeplessness, agitation or sensations you can't switch off."],
        ["psychosis", "meditation", "qigong"],
        teacher=True,
    ),
    # ---------------- Ways of living ----------------
    "yangsheng-diet": _p(
        [
            "Ask your doctor first if you take insulin or tablets for diabetes. Eating less can drop your blood sugar too low.",
            "Leave out the advice about stopping early if you are pregnant or breastfeeding, underweight, still growing, or have ever had an eating disorder.",
        ],
        ["This is about eating slowly, not about eating little. Don't skip meals for it."],
        ["Stop if you find yourself worrying about food, or losing weight without meaning to, and talk to a doctor."],
        ["low_sugar"],
    ),
    "sleep-hygiene": _p(
        ["Follow your doctor's advice, not this, if you work nights, have bipolar disorder or take sleep medicine."],
        ["Don't cut your sleep short to rise early."],
        ["See a doctor if you have slept badly for weeks, or stop breathing or choke in your sleep."],
        [],
    ),
    "seasonal-living": _p(
        ["Ask your doctor how to handle hot weather if you have a heart or kidney condition, or take water tablets."],
        ["In heat, move early or late in the day, drink, and rest in the shade. Sweating more isn't better."],
        ["In heat, stop and cool down if you get a headache, cramps or feel sick."],
        [],
    ),
    "jing-conservation": _p(
        ["See a doctor about tiredness that lasts for weeks. Rest is not a treatment for it."],
        [],
        [],
        [],
    ),
    # ---------------- Micro ----------------
    "micro-kou-chi": _p(
        ["Leave it out if you have jaw pain, a jaw joint disorder, loose teeth, a new crown or recent dental work."],
        ["The sound should be barely there. Fewer taps are fine."],
        ["Stop if the jaw aches, clicks or tires."],
        ["jaw"],
    ),
    "micro-yan-jin": _p(
        ["Leave it out if you have trouble swallowing, or a sore or recently operated mouth."],
        ["Swallow once, normally, if three small swallows feel awkward."],
        ["Stop if you cough or choke."],
        [],
    ),
    "micro-laogong": _p(
        ["Leave it out if the skin of your hands is broken or sore."],
        ["Rub lightly if your hands or wrists are stiff."],
        [],
        [],
    ),
    "micro-eye-rest": _p(
        ["Leave it out if you have glaucoma or have been told your eye angles are narrow, a retinal condition, an eye infection, or a recent eye operation."],
        ["Take out contact lenses, or simply close the eyes and leave the hands down.", "Clean hands only."],
        ["Eye pain, sudden blurred vision or coloured rings around lights need a doctor the same day."],
        ["glaucoma", "angle"],
    ),
    "micro-wise-owl": _p(
        ["Leave it out if you have a neck injury, a disc problem in the neck, or vertigo."],
        ["Move slowly, turn less than you can, and look ahead between turns."],
        ["Stop if turning the head makes you dizzy, or sends pain or tingling down an arm, and see a doctor."],
        ["vertigo"],
    ),
    # ---------------- Walking ----------------
    "otg-xing-gong": _p([], [*_WALK, BALANCE], [], ["taichi"]),
    "otg-breath-and-step": _p([UNWELL_HEART], [*_WALK, "Use a shorter count, or none. Never hold the breath to fit the steps."], [], ["blood_pressure"]),
    "otg-wang-yuan": _p(
        ["Leave it out if you have double vision, or an eye condition that makes changing focus uncomfortable."],
        ["Stand still for it. Walk only where the way is flat and clear.", *_WALK, "Never look at the sun."],
        [],
        [],
    ),
}


def with_safety(p: dict) -> dict:
    """The practice with its safety page attached. Retired practices have none."""
    s = PRACTICE_SAFETY.get(p["practice_id"])
    if not s:
        return p
    return {**p, "safety": {k: v for k, v in s.items() if k != "teacher_only"}, "teacher_only": s["teacher_only"]}


def merged(practice_ids: Iterable[str]) -> dict:
    """One safety page for a session made of several practices, each line once."""
    out: dict = {"ask_first": [], "gentler": [], "stop": [], "sources": []}
    for pid in practice_ids:
        for key in out:
            for line in PRACTICE_SAFETY[pid][key]:
                if line not in out[key]:
                    out[key].append(line)
    # The line that ends every list stays last.
    out["stop"] = [s for s in out["stop"] if s != STOP] + [STOP]
    return out
