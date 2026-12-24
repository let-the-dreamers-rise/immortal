"""Twelve weeks, five minutes a day: the course a newcomer can follow.

Today answers "what do I do now". It never answered "why open this again
tomorrow". The course does: 84 short sessions in order, each with one new thing
in it, so every finished day has a next one waiting.

Rules this file keeps:
  - Five minutes. Every seventh day is a light one of three.
  - The next day waits for the practitioner. It never expires, nothing is
    "missed", and there is no streak. One new day opens per calendar day,
    because the point is returning, not finishing.
  - Dao practices only, built from steps already in the library, so each step
    has a figure and the safety notes carry over.
  - No holding the breath, nothing closed-eyed while standing or walking.
  - Hope, never a promise. Classical lines say what the tradition hoped for and
    are attributed; nothing says what will happen to the reader.
  - Day 84 is day 1 again, exactly. The practice is the same and the person
    has eighty-three days behind them.

Progress is read from the practitioner's own logs (``course_day``), so it is
private, and deleting an entry or an account removes it with nothing left over.
"""

from __future__ import annotations

from datetime import date
from typing import Iterable, List, Optional

from learn_content import (
    BROCADE_VERSE,
    DAODEJING_INFANT,
    DAODEJING_STILL,
    NEIJING_STANDING,
    OWL_VERSE,
    SPRING_WALK,
    ZHUANGZI_DAOYIN,
)
from practice_safety import merged
from seed_data import PRACTICES

FULL = 300
LIGHT = 180
DAYS_PER_WEEK = 7

_BY_ID = {p["practice_id"]: p for p in PRACTICES}


def _s(practice_id: str, step: int, text: str, seconds: Optional[int]) -> dict:
    """One step. ``step`` picks the library step whose figure is shown.

    ``seconds=None`` means "whatever is left of the session"; each day has
    exactly one such step, which is what keeps every day the same length.
    """
    return {"practice_id": practice_id, "step": step, "text": text, "seconds": seconds}


# --- Seated -----------------------------------------------------------------
SIT = _s("jinggong", 0, "Sit down, on a chair or a cushion. Let the shoulders drop.", 20)
CLOSE_SIT = _s("jinggong", 4, "Rub the hands together. Open the eyes gently, and get up when you are ready.", 20)
RUB = _s("micro-laogong", 1, "Rub the palms together until they are warm.", 25)
PALMS = _s("micro-laogong", 3, "Hold the palms a little apart. Notice what is there. Nothing at all is a fine answer.", 30)
KOU_CHI = _s("micro-kou-chi", 1, "Lips closed. Tap the teeth together lightly, thirty-six times. The sound should be small.", 40)
TONGUE = _s("micro-yan-jin", 0, "Run the tongue slowly around the outside of the teeth, a few times each way.", 30)
SWALLOW = _s("micro-yan-jin", 3, "Swallow in three small parts. Follow each one down as far as it goes.", 25)
EYES = _s("micro-eye-rest", 1, "Cup the warm palms over closed eyes. Rest them on the bone, never on the eyes. Stay in the dark.", 45)
FAR = _s("micro-eye-rest", 3, "Lower the hands. Look at the furthest thing you can see.", 25)
OWL_SEATED = _s("micro-wise-owl", 1, "Turn the head slowly to look over one shoulder, then the other. Go only as far as is easy.", 45)
THREE = _s("micro-dantian-breaths", 3, "Take three slow breaths, low in the belly. No holding.", 35)


def watch(seconds=None):
    return _s("shun-hu-xi", 1, "Breathe through the nose. Change nothing. Only notice the breath come and go.", seconds)


def belly(seconds=None):
    return _s("abdominal-breathing", 1, "One hand below the navel. Let the belly fill the hand as you breathe in, and sink as you breathe out.", seconds)


def longer(seconds=None):
    return _s("long-breath", 1, "Let each breath out be a little longer than the breath in. If it feels like work, make it shorter.", seconds)


def quiet(seconds=None):
    return _s("jinggong", 3, "Sit, and let the breath go on without you. When a thought takes you away, come back. Coming back is the practice.", seconds)


def dantian(seconds=None):
    return _s("dantian-breathing", 2, "Rest your attention three fingers below the navel, the way you would warm your hands at a small fire.", seconds)


def scan(seconds=None):
    return _s("deep-body-awareness", 1, "Move your attention slowly from the top of the head down to the feet. Change nothing on the way.", seconds)


# --- Standing and moving ----------------------------------------------------
STAND = _s("daoyin", 0, "Stand with the feet shoulder-width apart. Unlock the knees.", 20)
CLOSE_STAND = _s("daoyin", 4, "Stand still. Rest both hands on the lower belly, and let everything settle.", 25)
NECK = _s("daoyin", 1, "Turn the head slowly to one side, then the other. Then lift the shoulders, and let them fall.", 50)
FOLD = _s("daoyin", 2, "Bend the knees and fold a little way forward from the hips, back long. Hands on the thighs is plenty. Come up slowly.", 50)


# Said out loud, because a voice that jumps from standing to sitting loses people.
SIT_DOWN = _s("jinggong", 0, "Now sit down, and let the legs rest.", 20)


def stand_belly(seconds=None):
    return _s("otg-standing-in-transit", 3, "Arms down, still standing. Let the shoulders fall, and breathe into the belly.", seconds)


def reach(seconds=None):
    return _s("daoyin", 3, "Reach both arms up, then lean gently to one side and the other. Let the breath lead.", seconds)


def tree(seconds=None):
    return _s("zhan-zhuang", 1, "Hold the arms as if around a large, light ball. Eyes open, knees soft. Lower the arms whenever you like.", seconds)


def tall(seconds):
    return _s("zhan-zhuang", 2, "Let the shoulders soften and the top of the head float up.", seconds)


def stand_quiet(seconds=None):
    return _s("zhan-zhuang", 4, "Arms down, eyes open. Simply stand. Let the ground do the work.", seconds)


BROCADE_TEXT = (
    "Two Hands Hold Up the Heavens. Lift both palms up the front of the body and press them to the sky. Float them down at the sides.",
    "Draw the Bow. Step wide. Push one hand out to the side as the other draws back, and look past your finger. Then the other side.",
    "Separate Heaven and Earth. One palm presses up, the other presses down. Then change over.",
    "The Wise Owl Looks Back. Turn only the head, slowly, over one shoulder. Come back to the centre, then the other.",
    "Sway the Head, Swing the Tail. Stand wide, hands on the thighs, head higher than the heart. Lean and circle slowly, small and easy, one way and then the other.",
    "Two Hands Reach the Feet. Bend the knees, keep the back long, slide the hands down the legs, and rise again. The thighs are plenty.",
    "Clench the Fists. Stand wide. Push one fist slowly forward with steady eyes, draw it back, then the other.",
    "Lift the Heels. Stay near a wall. Rise onto the balls of the feet, then let the heels down softly. Seven times.",
)


def brocade(n: int, seconds=None):
    """Movement ``n`` (1 to 8) of the Eight Brocades."""
    return _s("ba-duan-jin", n - 1, BROCADE_TEXT[n - 1], seconds)


WALK = _s("otg-xing-gong", 0, "Walk a little slower than usual. Up and down a room is enough. Let the arms swing.", 40)
WALK_END = _s("otg-wang-yuan", 4, "Walk as you normally would. Then stop, and stand for one breath.", 25)


def soles(seconds=None):
    return _s("otg-xing-gong", 2, "Feel the soles of the feet, landing and leaving. Eyes up, on the way ahead.", seconds)


def count4(seconds=None):
    return _s("otg-breath-and-step", 1, "Breathe in for four steps and out for four steps. If that is too long, use three.", seconds)


def count6(seconds=None):
    return _s("otg-breath-and-step", 2, "In for four steps, out for six. Shorten it as soon as it feels tight.", seconds)


def wide(seconds=None):
    return _s("otg-wang-yuan", 2, "Look into the distance, then let the gaze go wide and take in the edges. Walk on only where the way is clear.", seconds)


ANIMAL_TEXT = (
    "Tiger. Spread the fingers, reach up slowly, and draw the claws down. Strong hands, soft shoulders.",
    "Deer. Turn the waist gently to one side and look back at your own tail. Then the other side.",
    "Bear. Let the weight roll slowly from one foot to the other. Heavy, round, in no hurry.",
    "Monkey. Lift the hands and shoulders quickly, look to one side, and drop them. Light and quick.",
    "Crane. Open the arms like wings and shift onto one leg. Stay near a wall, and keep the toes down if you like.",
)


def animal(n: int, seconds=None):
    return _s("wu-qin-xi", n - 1, ANIMAL_TEXT[n - 1], seconds)


def frolic(seconds=None):
    return _s("wu-qin-xi", 5, "Be any animal you like. Change whenever you want. Nobody is watching, and nobody would mind.", seconds)


# --- Safety -----------------------------------------------------------------
# One short line per practice, shown before a day that uses it. The library's
# full notes stay on each practice's own page.
SAFETY = {
    "micro-kou-chi": "Skip the teeth tapping with jaw pain, loose teeth or recent dental work.",
    "micro-eye-rest": "Skip the eye step with glaucoma, a retinal condition, an eye infection or recent eye surgery.",
    "micro-wise-owl": "Skip the head turns with a neck injury or vertigo.",
    "micro-yan-jin": "Skip the swallowing with trouble swallowing or a sore mouth.",
    "micro-laogong": "Skip the rubbing if your hands are sore.",
    "micro-dantian-breaths": "Never hold the breath.",
    "shun-hu-xi": "If you feel light-headed or uneasy, open the eyes and breathe normally.",
    "abdominal-breathing": "If you feel light-headed or uneasy, open the eyes and breathe normally.",
    "dantian-breathing": "If you feel light-headed or uneasy, open the eyes and breathe normally.",
    "jinggong": "If stillness turns to panic, open the eyes, move and stop.",
    "daoyin": "Never stretch into pain. Skip the fold with fragile bones, a back problem, high blood pressure, glaucoma or dizziness.",
    "ba-duan-jin": "Never move into pain. With fragile bones, a back problem, high blood pressure, glaucoma or dizziness, stay upright and small, and skip any bend.",
    "wu-qin-xi": "Keep it small with sore joints, fragile bones or a back problem, and stay near a wall for the crane.",
    "zhan-zhuang": "Lower the arms and sit down if you feel faint or shake hard.",
    "long-breath": "With a heart or lung condition, ask your doctor before lengthening the breath.",
    "otg-breath-and-step": "Never hold the breath. If you feel light-headed, breathe normally.",
    "otg-xing-gong": "Keep your eyes on where you are going. Not near traffic or on stairs.",
    "otg-standing-in-transit": "Sit down if you feel faint.",
    "otg-wang-yuan": "Stand still to look around, unless the way is flat and clear.",
    "deep-body-awareness": "If looking inward becomes distressing, open the eyes and stop.",
}


def _d(title: str, notice: str, *steps: dict, light: bool = False) -> dict:
    total = LIGHT if light else FULL
    fixed = sum(s["seconds"] or 0 for s in steps)
    out = [{**s, "seconds": s["seconds"] if s["seconds"] is not None else total - fixed} for s in steps]
    return {"title": title, "notice": notice, "light": light, "seconds": total, "steps": out}


# The first day, and the last one.
_FIRST = (SIT, RUB, PALMS, watch(), THREE, CLOSE_SIT)

WEEKS: List[dict] = [
    {
        "title": "Arrive",
        "hanzi": "始",
        "pinyin": "shǐ",
        "meaning": "to begin",
        "about": "Sit down once a day. That is the whole of week one. The hands, the breath, the eyes: small things you can do in a chair, in ordinary clothes.",
        "classic": {"zh": "千里之行，始於足下。", "en": "A journey of a thousand li begins beneath your feet.", "source": "Daodejing, chapter 64"},
        "days": [
            _d("The first five minutes", "You don't have to feel anything. You only have to sit down.", *_FIRST),
            _d("Tap the teeth", "One of the oldest morning habits in the Daoist books. It is allowed to feel silly.", SIT, KOU_CHI, TONGUE, SWALLOW, watch(), CLOSE_SIT),
            _d("Rest the eyes", "How long is it since your eyes had nothing to do?", SIT, RUB, EYES, FAR, watch(), CLOSE_SIT),
            _d("Look over your shoulder", "Notice which side turns more easily. Leave it that way.", SIT, OWL_SEATED, THREE, watch(), CLOSE_SIT),
            _d("Three low breaths", "The belly may not move much yet. It will find its own way.", SIT, belly(60), THREE, watch(), CLOSE_SIT),
            _d("All of it, slowly", "You already know every part of today.", SIT, KOU_CHI, RUB, EYES, THREE, watch(), CLOSE_SIT),
            _d("A light day", "Three minutes. Resting is part of the course, not a break from it.", SIT, RUB, PALMS, watch(), CLOSE_SIT, light=True),
        ],
    },
    {
        "title": "Breathe low",
        "hanzi": "息",
        "pinyin": "xī",
        "meaning": "breath, and also rest",
        "about": "The same Chinese character means breath and rest. This week the breath moves down from the chest to the belly, by letting it rather than pushing it.",
        "classic": DAODEJING_INFANT,
        "days": [
            _d("A hand on the belly", "Let the hand do the listening.", SIT, belly(), THREE, CLOSE_SIT),
            _d("Quiet chest", "Put the other hand on the chest. See if it can stay still.", SIT, watch(60), belly(), CLOSE_SIT),
            _d("Warm hand, slow breath", "Warm the palm first. The belly notices.", SIT, RUB, belly(), CLOSE_SIT),
            _d("Out a little longer", "Not a deep breath. Only an unhurried one.", SIT, belly(90), longer(), CLOSE_SIT),
            _d("So quiet you can't hear it", "Can you breathe without making a sound?", SIT, longer(90), watch(), CLOSE_SIT),
            _d("Belly, then nothing", "Do the belly breath for a while. Then stop doing it, and see what the breath does by itself.", SIT, belly(120), watch(), CLOSE_SIT),
            _d("A light day", "Two weeks of days, and you are still here. Three easy minutes.", SIT, belly(), CLOSE_SIT, light=True),
        ],
    },
    {
        "title": "Loosen",
        "hanzi": "鬆",
        "pinyin": "sōng",
        "meaning": "loose, let go",
        "about": "Now you stand up. These are plain stretches, the everyday end of daoyin, a practice older than most of the books that describe it.",
        "classic": ZHUANGZI_DAOYIN,
        "days": [
            _d("Neck and shoulders", "Most of us carry the day up here. Put it down for five minutes.", STAND, NECK, reach(100), stand_quiet(), CLOSE_STAND),
            _d("Fold and rise", "Coming up slowly is the good part.", STAND, NECK, FOLD, reach(90), stand_quiet(), CLOSE_STAND),
            _d("Reach", "Reach the way you do when you wake up well.", STAND, reach(120), FOLD, stand_quiet(), CLOSE_STAND),
            _d("Stretch, then sit", "Notice how different sitting feels after moving.", STAND, NECK, FOLD, reach(60), SIT_DOWN, belly(), CLOSE_SIT),
            _d("Half the effort", "Do everything today at half the size. See what you lose. It may be nothing.", STAND, NECK, FOLD, reach(90), stand_quiet(), CLOSE_STAND),
            _d("One long morning stretch", "No gaps today. Let each movement turn into the next.", STAND, reach(80), NECK, FOLD, stand_quiet(), CLOSE_STAND),
            _d("A light day", "Three minutes, sitting. Let the week sink in.", SIT, RUB, PALMS, belly(), CLOSE_SIT, light=True),
        ],
    },
    {
        "title": "Stand like a tree",
        "hanzi": "立",
        "pinyin": "lì",
        "meaning": "to stand",
        "about": "Standing still, on purpose, is one of the simplest practices there is, and one of the most interesting. The arms hold a ball that isn't there. It starts at one minute.",
        "classic": NEIJING_STANDING,
        "days": [
            _d("One minute of standing", "Your legs may tremble a little. If they shake hard, sit down. That counts too.", STAND, NECK, tree(60), reach(70), stand_quiet(), CLOSE_STAND),
            _d("The light ball", "The ball weighs nothing. Do your arms believe it?", STAND, NECK, tree(75), stand_quiet(), CLOSE_STAND),
            _d("The crown floats", "Feet heavy, head light. Both at once.", STAND, reach(60), tree(90), tall(30), stand_quiet(), CLOSE_STAND),
            _d("Breathe while you stand", "The belly from week two is still there, under the arms.", STAND, NECK, tree(100), stand_belly(), CLOSE_STAND),
            _d("Two minutes", "Twice as long as the first day of this week.", STAND, NECK, tree(120), stand_quiet(), CLOSE_STAND),
            _d("A little longer", "If you lower the arms early, you have still done it.", STAND, reach(50), tree(150), stand_quiet(), CLOSE_STAND),
            _d("A light day", "Four weeks. Pines grow about this fast too.", SIT, belly(60), quiet(), CLOSE_SIT, light=True),
        ],
    },
    {
        "title": "Brocades one and two",
        "hanzi": "錦",
        "pinyin": "jǐn",
        "meaning": "brocade, woven silk",
        "about": "The Eight Brocades are a set of eight movements people in China have practised for some eight hundred years. You will learn two a week. Tap \"How to do it\" on any movement to see it explained.",
        "classic": BROCADE_VERSE,
        "days": [
            _d("Hold up the heavens", "This is where nearly everyone who learns the set begins.", STAND, NECK, brocade(1, 110), stand_quiet(), CLOSE_STAND),
            _d("The same one, slower", "Match it to the breath: in as the hands rise, out as they fall.", STAND, brocade(1, 120), stand_quiet(), reach(60), CLOSE_STAND),
            _d("Draw the bow", "Really look at the hawk. The eyes are half the movement.", STAND, brocade(1, 70), brocade(2, 100), stand_quiet(), CLOSE_STAND),
            _d("Both sides of the bow", "One side will be better. Be polite to the other one.", STAND, NECK, brocade(2, 120), stand_quiet(), CLOSE_STAND),
            _d("One, then two", "Let the end of the first be the start of the second.", STAND, brocade(1, 100), brocade(2, 100), stand_quiet(), CLOSE_STAND),
            _d("Two brocades and a tree", "Old friends today: two movements, and the ball.", STAND, brocade(1, 75), brocade(2, 75), tree(), CLOSE_STAND),
            _d("A light day", "Try picturing the two movements while you sit perfectly still.", SIT, quiet(), THREE, CLOSE_SIT, light=True),
        ],
    },
    {
        "title": "Brocades three and four",
        "hanzi": "瞧",
        "pinyin": "qiáo",
        "meaning": "to look, to glance back",
        "about": "Two more. One separates heaven and earth with the hands. The other is the owl you met in week one, standing up this time.",
        "classic": OWL_VERSE,
        "days": [
            _d("Heaven and earth", "One hand up, one hand down, and you in the middle.", STAND, brocade(1, 60), brocade(3, 100), stand_quiet(), CLOSE_STAND),
            _d("Press both ways", "The lower hand works just as hard as the upper one.", STAND, NECK, brocade(3, 120), stand_quiet(), CLOSE_STAND),
            _d("The owl, standing", "Only the head turns. The shoulders stay where they are.", STAND, brocade(3, 70), brocade(4, 90), stand_quiet(), CLOSE_STAND),
            _d("Slow as an owl", "How slowly can you turn without stopping?", STAND, brocade(1, 60), brocade(4, 100), stand_quiet(), CLOSE_STAND),
            _d("Four in a row", "Halfway through the brocades. You are nearly halfway through the course.", STAND, brocade(1, 60), brocade(2, 65), brocade(3, 60), brocade(4), CLOSE_STAND),
            _d("Day forty-one", "Say the names as you go: heavens, bow, heaven and earth, owl.", STAND, brocade(1, 60), brocade(2, 65), brocade(3, 60), brocade(4), CLOSE_STAND),
            _d("Halfway, and a light day", "Forty-two days. Look back over your shoulder at that.", SIT, OWL_SEATED, quiet(), CLOSE_SIT, light=True),
        ],
    },
    {
        "title": "Brocades five and six",
        "hanzi": "柔",
        "pinyin": "róu",
        "meaning": "soft, supple",
        "about": "These two go lower. Do them small. In this tradition soft is not the opposite of strong. It is how strong things last.",
        "classic": {"zh": "柔弱者生之徒。", "en": "The soft and yielding are companions of life.", "source": "Daodejing, chapter 76"},
        "days": [
            _d("Sway the head", "Smaller than you think. The circle can fit inside a doorway.", STAND, NECK, brocade(5, 100), stand_quiet(), CLOSE_STAND),
            _d("Let the tail swing", "Head goes one way, hips go the other. It clicks when you stop trying.", STAND, brocade(4, 60), brocade(5, 90), stand_quiet(), CLOSE_STAND),
            _d("Reach the feet", "Thighs will do for feet. Nobody is measuring.", STAND, FOLD, brocade(6, 110), stand_quiet(), CLOSE_STAND),
            _d("Down and up", "Out as you go down, in as you rise.", STAND, brocade(5, 75), brocade(6, 90), stand_quiet(), CLOSE_STAND),
            _d("Three to six", "The middle of the set, in one piece.", STAND, brocade(3, 60), brocade(4, 55), brocade(5, 70), brocade(6), CLOSE_STAND),
            _d("Six in a row", "Six movements you didn't know three weeks ago.", STAND, brocade(1, 42), brocade(2, 42), brocade(3, 42), brocade(4, 40), brocade(5, 45), brocade(6), CLOSE_STAND),
            _d("A light day", "Seven weeks. Sit, and let the legs have it easy.", SIT, belly(60), scan(), CLOSE_SIT, light=True),
        ],
    },
    {
        "title": "The whole brocade",
        "hanzi": "成",
        "pinyin": "chéng",
        "meaning": "to become whole",
        "about": "The last two movements, and then all eight in one go. At the end of this week you will have been through a complete set that you can keep, with or without this app.",
        "classic": {"zh": "合抱之木，生於毫末。", "en": "A tree as wide as your arms can reach grew from a tiny shoot.", "source": "Daodejing, chapter 64"},
        "days": [
            _d("Clench the fists", "Slow fists, steady eyes. Strength without any hurry.", STAND, brocade(2, 65), brocade(7, 100), stand_quiet(), CLOSE_STAND),
            _d("Lift the heels", "Seven small rises. The last movement of the set.", STAND, brocade(7, 80), brocade(8, 60), stand_quiet(), CLOSE_STAND),
            _d("Five to eight", "The second half, start to finish.", STAND, brocade(5, 65), brocade(6, 60), brocade(7, 65), brocade(8), CLOSE_STAND),
            _d("One to four", "The first half again. Notice how much of it you no longer think about.", STAND, brocade(1, 65), brocade(2, 65), brocade(3, 60), brocade(4), CLOSE_STAND),
            _d("All eight", "The whole set, once through. If you lose your place, the next one is coming.",
               brocade(1, 38), brocade(2, 42), brocade(3, 38), brocade(4, 34), brocade(5, 40), brocade(6, 38), brocade(7, 38), brocade(8)),
            _d("All eight again", "Yesterday you followed it. Today, try to be a moment ahead of the voice.",
               brocade(1, 38), brocade(2, 42), brocade(3, 38), brocade(4, 34), brocade(5, 40), brocade(6, 38), brocade(7, 38), brocade(8)),
            _d("A light day", "You know a set people have handed down for centuries. Sit with that for three minutes.", SIT, quiet(), CLOSE_SIT, light=True),
        ],
    },
    {
        "title": "Walk",
        "hanzi": "行",
        "pinyin": "xíng",
        "meaning": "to walk, to practise",
        "about": "In Chinese one character means both walking and practising. This week the practice leaves the mat. A corridor will do. So will a quiet path, away from traffic.",
        "classic": SPRING_WALK,
        "days": [
            _d("Feel the soles", "You have walked all your life. Today, notice one minute of it.", WALK, soles(), WALK_END),
            _d("Four in, four out", "Let the feet keep count.", WALK, count4(150), soles(), WALK_END),
            _d("Look far", "Lift the eyes to the furthest thing there is. Then let the edges in.", WALK, soles(60), wide(), WALK_END),
            _d("A longer way out", "In for four, out for six. Only if it is easy.", WALK, count4(70), count6(90), soles(), WALK_END),
            _d("Walk, then stand", "Stop walking and stand. Something in you keeps moving for a while.", WALK, soles(110), tree(80), stand_quiet(), CLOSE_STAND),
            _d("No counting", "Just walk. You know what to notice now.", WALK, wide(70), soles(), WALK_END),
            _d("A light day", "Sit down and let the feet rest. They have earned it.", SIT, scan(), CLOSE_SIT, light=True),
        ],
    },
    {
        "title": "Five animals",
        "hanzi": "戲",
        "pinyin": "xì",
        "meaning": "play",
        "about": "The physician Hua Tuo is said to have taught five animals about eighteen hundred years ago, and he called them a game. One animal a day. Being a little ridiculous is correct.",
        "classic": {"zh": "人體欲得勞動，但不當使極爾。", "en": "The body wants to be worked, but never to the limit.", "source": "Hua Tuo, as recorded in his biography in the Hou Hanshu (5th century)"},
        "days": [
            _d("Tiger", "Claws in the fingers, nothing in the shoulders.", STAND, NECK, animal(1, 110), stand_quiet(), CLOSE_STAND),
            _d("Deer", "Turn and look for your own tail.", STAND, animal(1, 60), animal(2, 110), stand_quiet(), CLOSE_STAND),
            _d("Bear", "Nobody hurries a bear.", STAND, animal(2, 60), animal(3, 110), stand_quiet(), CLOSE_STAND),
            _d("Monkey", "Quick up, soft down. Smiling is part of the form.", STAND, animal(3, 60), animal(4, 100), stand_quiet(), CLOSE_STAND),
            _d("Crane", "In Chinese painting the crane stands beside the pine, for long life hoped for.", STAND, animal(4, 50), animal(5, 110), stand_quiet(), CLOSE_STAND),
            _d("All five", "A whole small zoo in five minutes. End as whichever one you liked.", STAND, animal(1, 40), animal(2, 40), animal(3, 40), animal(4, 35), animal(5, 40), frolic(), CLOSE_STAND),
            _d("A light day", "Ten weeks. Even tigers sleep most of the day.", SIT, RUB, PALMS, quiet(), CLOSE_SIT, light=True),
        ],
    },
    {
        "title": "Sit still",
        "hanzi": "靜",
        "pinyin": "jìng",
        "meaning": "stillness",
        "about": "The tradition puts movement before stillness, and so has this course. This week there is less and less to do.",
        "classic": DAODEJING_STILL,
        "days": [
            _d("Two minutes of quiet", "The mind will wander. That is not failing. Noticing is the practice.", SIT, belly(80), quiet(), THREE, CLOSE_SIT),
            _d("The small fire", "Rest your attention low, below the navel, where the breath goes.", SIT, RUB, dantian(), CLOSE_SIT),
            _d("Listen downward", "Head to feet, slowly, like lowering a lantern into a well.", SIT, scan(150), quiet(), CLOSE_SIT),
            _d("Move, then stop", "Movement is a good door into stillness.", STAND, brocade(1, 60), NECK, SIT_DOWN, quiet(), CLOSE_SIT),
            _d("Fewer words", "The voice will leave you alone for longer today.", SIT, dantian(60), quiet(), CLOSE_SIT),
            _d("Four minutes", "Almost the whole session is quiet. You can open your eyes whenever you like.", SIT, quiet(), CLOSE_SIT),
            _d("A light day", "Three minutes, and nothing to get right.", SIT, watch(), CLOSE_SIT, light=True),
        ],
    },
    {
        "title": "Keep it",
        "hanzi": "根",
        "pinyin": "gēn",
        "meaning": "root",
        "about": "The last week goes back through everything, so you can tell which practices are yours. Something kept for twelve weeks has roots. The old practitioners would have called that a beginning, and meant it kindly.",
        "classic": {"zh": "是謂深根固柢，長生久視之道。", "en": "This is called deep roots and a firm base, the way of long life and lasting sight.", "source": "Daodejing, chapter 59"},
        "days": [
            _d("The breath again", "Week two, revisited. What is easier than it was?", SIT, belly(100), longer(70), watch(), CLOSE_SIT),
            _d("The tree again", "It started at one minute. Lower the arms whenever you like.", STAND, NECK, tree(150), stand_quiet(), CLOSE_STAND),
            _d("The brocade again", "All eight. By now some of them feel like yours.",
               brocade(1, 38), brocade(2, 42), brocade(3, 38), brocade(4, 34), brocade(5, 40), brocade(6, 38), brocade(7, 38), brocade(8)),
            _d("The walk again", "Pick somewhere quiet you like, and walk there.", WALK, soles(80), wide(70), count4(), WALK_END),
            _d("The quiet again", "Tomorrow is the last new day. Today is only today.", SIT, dantian(80), quiet(), CLOSE_SIT),
            _d("One of everything", "A breath, a brocade, an animal, a tree, and a rest.", STAND, brocade(1, 60), animal(3, 50), tree(60), SIT_DOWN, belly(), CLOSE_SIT),
            _d("The first five minutes, again", "This is exactly the practice you did on day one. The practice is the same. Notice who is doing it.", *_FIRST),
        ],
    },
]

TOTAL_DAYS = len(WEEKS) * DAYS_PER_WEEK
DAYS: List[dict] = [d for w in WEEKS for d in w["days"]]

# Steps shorter than this are the way in and out, not a practice of their own.
_COUNTS_FROM = 30


def valid_day(n) -> bool:
    return isinstance(n, int) and 1 <= n <= TOTAL_DAYS


def practices_in(n: int) -> List[str]:
    """The library practices day ``n`` really contains, in order."""
    out: List[str] = []
    for s in DAYS[n - 1]["steps"]:
        if s["seconds"] >= _COUNTS_FROM and s["practice_id"] not in out:
            out.append(s["practice_id"])
    return out


def _week_of(n: int) -> int:
    return (n - 1) // DAYS_PER_WEEK


def day_card(n: int) -> dict:
    """A day as a list or Today shows it, without the steps."""
    d = DAYS[n - 1]
    w = _week_of(n)
    return {
        "day": n,
        "week": w + 1,
        "title": d["title"],
        "notice": d["notice"],
        "light": d["light"],
        "minutes": d["seconds"] // 60,
        "week_title": WEEKS[w]["title"],
        "week_hanzi": WEEKS[w]["hanzi"],
    }


def day_session(n: int) -> dict:
    """Day ``n`` in the shape the guided session plays."""
    d = DAYS[n - 1]
    used = {s["practice_id"] for s in d["steps"]}
    notes, details = [], []
    for s in d["steps"]:
        # Only what the day really practises: standing up is not a stretch.
        note = SAFETY.get(s["practice_id"]) if s["seconds"] >= _COUNTS_FROM else None
        if s["practice_id"] == "daoyin" and "ba-duan-jin" in used:
            note = None  # the brocade's line already says all of it
        if note and note not in notes:
            notes.append(note)
        cards = _BY_ID[s["practice_id"]].get("step_details")
        details.append(cards[s["step"]] if cards else None)
    return {
        **day_card(n),
        "practice_id": f"course-{n}",
        "seconds": d["seconds"],
        "time_min": d["seconds"] // 60,
        "instructions": [s["text"] for s in d["steps"]],
        "step_weights": [s["seconds"] for s in d["steps"]],
        "step_details": details,
        "figures": [{"practice_id": s["practice_id"], "step": s["step"]} for s in d["steps"]],
        "safety_note": " ".join(notes) or None,
        "safety": merged(practices_in(n)),
    }


# ---------------------------------------------------------------------------
# Where someone is
# ---------------------------------------------------------------------------
def first_dates(logs: Iterable[dict]) -> dict:
    """{course day: the first local date it was practised} from a member's logs."""
    out: dict = {}
    for log in logs:
        n, day = log.get("course_day"), log.get("date")
        if valid_day(n) and day and (n not in out or day < out[n]):
            out[n] = day
    return out


def next_day(done: dict) -> Optional[int]:
    return next((n for n in range(1, TOTAL_DAYS + 1) if n not in done), None)


def accepts(done: dict, n: int, today: str) -> bool:
    """Whether practising day ``n`` today belongs to the course.

    Any day already done can be repeated. The next one opens once per date.
    """
    if n in done:
        return True
    return n == next_day(done) and today not in done.values()


def _waited(last: Optional[str], today: str) -> int:
    """Whole days left out since the last course day (0 for yesterday or today)."""
    if not last:
        return 0
    return max(0, (date.fromisoformat(today) - date.fromisoformat(last)).days - 1)


def progress(done: dict, today: str, paused: bool = False) -> dict:
    upcoming = next_day(done)
    finished = upcoming is None
    done_today = today in done.values()
    # After today's day is done, the week to show is still today's.
    current = upcoming or TOTAL_DAYS
    if done_today and not finished:
        current = max(n for n, day in done.items() if day == today)
    waited = _waited(max(done.values()) if done else None, today)
    return {
        "started": bool(done),
        "finished": finished,
        "paused": paused and not finished,
        "days_done": len(done),
        "total_days": TOTAL_DAYS,
        "week": _week_of(current) + 1,
        "total_weeks": len(WEEKS),
        "done_today": done_today,
        "next": day_card(upcoming) if upcoming else None,
        "welcome_back": (
            f"Day {upcoming} has been waiting for you. Nothing was lost."
            if waited >= 2 and upcoming and not done_today
            else None
        ),
    }


def outline(done: dict) -> List[dict]:
    return [
        {
            "week": i + 1,
            **{k: w[k] for k in ("title", "hanzi", "pinyin", "meaning", "about", "classic")},
            "days": [
                {**day_card(i * DAYS_PER_WEEK + j + 1), "done_on": done.get(i * DAYS_PER_WEEK + j + 1)}
                for j in range(DAYS_PER_WEEK)
            ],
        }
        for i, w in enumerate(WEEKS)
    ]
