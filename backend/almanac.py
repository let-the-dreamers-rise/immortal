"""A small Chinese almanac for the Today screen: the solar term, the double
hour, and a classical line for the day.

The 24 solar terms (節氣) divide the sun's year into fortnights and were the
farmer's and physician's calendar. Their start dates move by a day at most
from year to year, so a fixed table is accurate enough for a daily note. They
describe the Northern Hemisphere's seasons, and the note says so.

The double hours (時辰) and the organ each was assigned come from the
traditional 'midday-midnight' organ clock of Chinese medicine. They are
offered as tradition, never as physiology.
"""

from datetime import datetime

# (month, day it begins, hanzi, pinyin, English, a yangsheng note)
SOLAR_TERMS = [
    (1, 6, "小寒", "xiǎo hán", "Minor Cold", "The cold deepens. Keep the feet and lower back warm, and favour warm, cooked food."),
    (1, 20, "大寒", "dà hán", "Major Cold", "The coldest fortnight. Rest more than usual; winter is for storing, not spending."),
    (2, 4, "立春", "lì chūn", "Beginning of Spring", "Spring begins in the calendar before the weather. Start rising a little earlier."),
    (2, 19, "雨水", "yǔ shuǐ", "Rain Water", "Snow turns to rain. Damp weather: keep the body warm and dry, and move a little every day."),
    (3, 6, "驚蟄", "jīng zhé", "Awakening of Insects", "The first thunder wakes what slept. A good fortnight to begin a new practice."),
    (3, 21, "春分", "chūn fēn", "Spring Equinox", "Day and night are equal. Balance is the theme: activity and rest in equal measure."),
    (4, 5, "清明", "qīng míng", "Clear and Bright", "The air clears and families visit the graves of their ancestors. Walk outdoors and look far."),
    (4, 20, "穀雨", "gǔ yǔ", "Grain Rain", "Rain for the seedlings. The last term of spring; ease into lighter food."),
    (5, 6, "立夏", "lì xià", "Beginning of Summer", "Summer begins. The Neijing says to rise early and not resent the long days."),
    (5, 21, "小滿", "xiǎo mǎn", "Grain Buds", "Grain fills but is not yet ripe. Small and not quite full is a good way to eat, too."),
    (6, 6, "芒種", "máng zhòng", "Grain in Ear", "The busiest farming fortnight. Practise early, before the heat."),
    (6, 21, "夏至", "xià zhì", "Summer Solstice", "The longest day; yang at its height. A short rest after lunch is the classic advice."),
    (7, 7, "小暑", "xiǎo shǔ", "Minor Heat", "Heat builds. Slower movement, more stillness, and nothing iced."),
    (7, 23, "大暑", "dà shǔ", "Major Heat", "The hottest fortnight. Practise at dawn or dusk and keep the heart calm."),
    (8, 8, "立秋", "lì qiū", "Beginning of Autumn", "Autumn begins on the calendar while it is still hot. Start going to bed a little earlier."),
    (8, 23, "處暑", "chǔ shǔ", "End of Heat", "The heat withdraws. Mornings and evenings cool; dress for the change."),
    (9, 8, "白露", "bái lù", "White Dew", "Dew forms at night. The air dries; drink warm water and protect the throat."),
    (9, 23, "秋分", "qiū fēn", "Autumn Equinox", "Day and night are equal again. A time for gathering in, not starting out."),
    (10, 8, "寒露", "hán lù", "Cold Dew", "Dew turns cold. Keep the feet warm; the old saying is that cold enters through them."),
    (10, 23, "霜降", "shuāng jiàng", "Frost's Descent", "The first frost. The last term of autumn: settle the routine before winter."),
    (11, 7, "立冬", "lì dōng", "Beginning of Winter", "Winter begins. The Neijing says to go to bed early and rise late, waiting for the sun."),
    (11, 22, "小雪", "xiǎo xuě", "Minor Snow", "Light snow in the north. Warm, cooked food and longer stillness practice."),
    (12, 7, "大雪", "dà xuě", "Major Snow", "Heavy snow. Conserve: shorter movement, longer rest."),
    (12, 22, "冬至", "dōng zhì", "Winter Solstice", "The longest night; yin at its height and yang reborn. Traditionally a day for family and rest."),
]

# Double hours, starting at 23:00. (hanzi, animal, organ in the organ clock, note)
SHICHEN = [
    ("子", "Rat", "gallbladder", "The deepest hours. The tradition says be asleep before they begin."),
    ("丑", "Ox", "liver", "Said to be when the liver restores the blood. Sleep."),
    ("寅", "Tiger", "lungs", "The breath's hour. Early risers practised breathing now."),
    ("卯", "Rabbit", "large intestine", "Sunrise. A glass of warm water and a little movement."),
    ("辰", "Dragon", "stomach", "Breakfast, the meal the tradition says to take seriously."),
    ("巳", "Snake", "spleen", "Clear-headed hours for work."),
    ("午", "Horse", "heart", "Midday, yang at its peak. A short rest settles the heart."),
    ("未", "Goat", "small intestine", "After lunch. A slow walk helps the meal settle."),
    ("申", "Monkey", "bladder", "The afternoon dip. Drink water and move."),
    ("酉", "Rooster", "kidneys", "Dusk. Ease off the day's effort."),
    ("戌", "Dog", "pericardium", "Evening. Gentle company and quiet."),
    ("亥", "Pig", "Triple Burner", "Wind down. Screens away, lights low."),
]

CLASSICS = [
    ("上善若水。", "The highest good is like water.", "Daodejing, chapter 8"),
    ("千里之行，始於足下。", "A journey of a thousand li begins beneath your feet.", "Daodejing, chapter 64"),
    ("知人者智，自知者明。", "Knowing others is wisdom. Knowing yourself is clarity.", "Daodejing, chapter 33"),
    ("知足不辱，知止不殆，可以長久。", "Know what is enough and you meet no disgrace. Know when to stop and you meet no danger. So you can last long.", "Daodejing, chapter 44"),
    ("人之生也柔弱，其死也堅強。", "Alive, a person is soft and supple. In death, stiff and hard.", "Daodejing, chapter 76"),
    ("為學日益，為道日損。", "In learning, something is added every day. In the Dao, something is let go every day.", "Daodejing, chapter 48"),
    ("致虛極，守靜篤。", "Reach emptiness to the full. Keep stillness steadily.", "Daodejing, chapter 16"),
    ("專氣致柔，能如嬰兒乎？", "Gathering the breath until it is soft, can you be like an infant?", "Daodejing, chapter 10"),
    ("吾生也有涯，而知也無涯。", "My life has a limit, but knowing has none.", "Zhuangzi, chapter 3, 'The Secret of Nourishing Life'"),
    ("真人之息以踵，眾人之息以喉。", "The true person breathes all the way down to the heels. Most people breathe only from the throat.", "Zhuangzi, chapter 6"),
    ("吹呴呼吸，吐故納新。", "Blowing and breathing, breathing out the old and taking in the new.", "Zhuangzi, chapter 15"),
    ("聬惔虛無，真氣從之。", "Be calm and empty, and the true qi follows.", "Huangdi Neijing, Suwen, chapter 1"),
    ("食飲有節，起居有常，不妄作勞。", "Eat and drink in measure, rise and rest at regular hours, and do not wear yourself out for nothing.", "Huangdi Neijing, Suwen, chapter 1"),
    ("聖人不治已病治未病。", "The sage does not treat the illness that has come, but the illness that has not yet come.", "Huangdi Neijing, Suwen, chapter 2"),
]


def solar_term(now: datetime) -> dict:
    """The term in effect on `now`'s date, and the one that follows it."""
    md = (now.month, now.day)
    current = SOLAR_TERMS[-1]  # Before 6 January it is still Winter Solstice.
    for term in SOLAR_TERMS:
        if (term[0], term[1]) <= md:
            current = term
    i = SOLAR_TERMS.index(current)
    nxt = SOLAR_TERMS[(i + 1) % len(SOLAR_TERMS)]
    month, day, hanzi, pinyin, english, note = current
    return {
        "hanzi": hanzi,
        "pinyin": pinyin,
        "name": english,
        "note": note,
        "index": i,
        "next": {"hanzi": nxt[2], "name": nxt[4], "month": nxt[0], "day": nxt[1]},
    }


def shichen(now: datetime) -> dict:
    """The double hour: 子 runs 23:00 to 01:00, 丑 01:00 to 03:00, and so on."""
    i = ((now.hour + 1) % 24) // 2
    hanzi, animal, organ, note = SHICHEN[i]
    start = (23 + 2 * i) % 24
    return {
        "hanzi": hanzi + "時",
        "animal": animal,
        "organ": organ,
        "note": note,
        "hours": f"{start:02d}:00–{(start + 2) % 24:02d}:00",
    }


def classic_for(now: datetime) -> dict:
    zh, en, source = CLASSICS[now.toordinal() % len(CLASSICS)]
    return {"zh": zh, "en": en, "source": source}


def almanac(now: datetime) -> dict:
    return {"solar_term": solar_term(now), "shichen": shichen(now), "classic": classic_for(now)}
