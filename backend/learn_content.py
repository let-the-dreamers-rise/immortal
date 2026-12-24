"""The "Learn" layer: what each practice is called, where it comes from, what
to expect, and what people get wrong.

Rules this file keeps:
  - Classical lines are quoted only where the wording is well established
    (Zhuangzi, Daodejing, Huangdi Neijing, the Hou Hanshu life of Hua Tuo, the
    Ba Duan Jin verse). Where no reliable line exists, `classic` is None
    rather than an invented quotation.
  - Attributions that are legend are called legend.
  - "What you may notice" describes common experience, never a promise, and
    never a medical effect.
"""


def _l(hanzi, pinyin, meaning, story, notice, mistakes, terms, classic=None):
    return {
        "hanzi": hanzi,
        "pinyin": pinyin,
        "meaning": meaning,
        "story": story,
        "classic": classic,
        "notice": notice,
        "mistakes": mistakes,
        "terms": terms,
    }


ZHUANGZI_DAOYIN = {
    "zh": "吹呴呼吸，吐故納新，熊經鳥申，為壽而已矣。",
    "en": "Blowing and breathing, breathing out the old and taking in the new, hanging like a bear and stretching like a bird: this is done for long life, nothing more.",
    "source": "Zhuangzi, chapter 15, 'Ingrained Ideas' (4th to 3rd century BCE)",
}
ZHUANGZI_HEELS = {
    "zh": "真人之息以踵，眾人之息以喉。",
    "en": "The true person breathes all the way down to the heels. Most people breathe only from the throat.",
    "source": "Zhuangzi, chapter 6, 'The Great Ancestral Teacher'",
}
NEIJING_STANDING = {
    "zh": "呼吸精氣，獨立守神，肌肉若一。",
    "en": "They breathed the essential qi, stood alone guarding the spirit, and their muscles were as one.",
    "source": "Huangdi Neijing, Suwen, chapter 1, describing the 'true people' of antiquity",
}
NEIJING_CALM = {
    "zh": "恬惔虛無，真氣從之，精神內守，病安從來。",
    "en": "Be calm and empty, and the true qi follows. Keep essence and spirit within, and where could illness come from?",
    "source": "Huangdi Neijing, Suwen, chapter 1",
}
NEIJING_MEASURE = {
    "zh": "食飲有節，起居有常，不妄作勞。",
    "en": "They ate and drank in measure, rose and rested at regular hours, and did not wear themselves out for nothing.",
    "source": "Huangdi Neijing, Suwen, chapter 1",
}
DAODEJING_STILL = {
    "zh": "致虛極，守靜篤。",
    "en": "Reach emptiness to the full. Keep stillness steadily.",
    "source": "Daodejing, chapter 16",
}
DAODEJING_INFANT = {
    "zh": "專氣致柔，能如嬰兒乎？",
    "en": "Gathering the breath until it is soft, can you be like an infant?",
    "source": "Daodejing, chapter 10",
}
ZHUANGZI_LISTEN = {
    "zh": "無聽之以耳而聽之以心，無聽之以心而聽之以氣。",
    "en": "Do not listen with the ears; listen with the heart-mind. Do not listen with the heart-mind; listen with qi.",
    "source": "Zhuangzi, chapter 4, on 'the fasting of the heart-mind'",
}
ZHUANGZI_FORGET = {
    "zh": "墮肢體，黜聰明，離形去知，同於大通，此謂坐忘。",
    "en": "Let the limbs fall away, set aside hearing and sight, leave the body and knowing behind, and join the great flow. This is called sitting and forgetting.",
    "source": "Zhuangzi, chapter 6",
}
HUA_TUO = {
    "zh": "人體欲得勞動，但不當使極爾。動搖則穀氣得消，血脈流通，病不得生，譬猶戶樞不朽是也。",
    "en": "The body wants to be worked, but never to the limit. Movement lets food be digested and the blood flow, so illness has nowhere to start, the way a door hinge that keeps turning never rots.",
    "source": "Hua Tuo, as recorded in his biography in the Hou Hanshu (5th century)",
}
SPRING_WALK = {
    "zh": "夜臥早起，廣步於庭。",
    "en": "Go to bed when night comes, rise early, and take long unhurried steps around the courtyard.",
    "source": "Huangdi Neijing, Suwen, chapter 2, advice for the spring months",
}
LINGSHU_CHANNELS = {
    "zh": "經脈者，所以能決死生，處百病，調虛實，不可不通。",
    "en": "The channels decide life and death, deal with the hundred illnesses and balance what is empty and full. They must be kept open.",
    "source": "Huangdi Neijing, Lingshu, chapter 10",
}
OWL_VERSE = {
    "zh": "五勞七傷往後瞧。",
    "en": "For the five strains and seven injuries, turn and look behind you.",
    "source": "The Ba Duan Jin verse, fourth line (traditional)",
}
BROCADE_VERSE = {
    "zh": "兩手托天理三焦。",
    "en": "Both hands hold up the heavens to put the Triple Burner in order.",
    "source": "The Ba Duan Jin verse, first line (traditional)",
}


LEARN = {
    "daoyin": _l(
        "導引", "dǎo yǐn", "Guiding and pulling: guiding the qi, stretching the body.",
        [
            "Daoyin is the oldest named movement practice in China. In 1973 archaeologists opening a tomb at Mawangdui, sealed in 168 BCE, found a silk painting of forty-four figures, men and women, young and old, stretching, bending and breathing. Several carry captions naming the animal they imitate.",
            "Before qigong existed as a word (it was coined in the twentieth century), this is what the practice was called. Every later set, from the Five Animals to the Eight Brocades, grew out of it.",
        ],
        {"first_week": "Stiff places announce themselves: hips, the backs of the legs, the shoulders. The breath tends to slow by itself in the last few minutes.",
         "first_month": "Stretches that felt like an effort become a place to rest. Many people notice they move a little more freely getting out of bed."},
        ["Bouncing into a stretch instead of breathing into it.", "Holding the breath at the hardest moment; that is when to breathe out.", "Copying the full range from day one. It may never be your range, and it doesn't have to be."],
        ["daoyin", "qi", "tuna"],
        ZHUANGZI_DAOYIN,
    ),
    "ba-duan-jin": _l(
        "八段錦", "bā duàn jǐn", "Eight pieces of brocade: eight movements as fine as silk.",
        [
            "Brocade was the most precious cloth in China, and the name says these eight movements are worth as much. The earliest written mention is from the twelfth century, in Hong Mai's collection of strange stories, which notes an official practising the 'eight brocades' at midnight.",
            "Popular tradition credits the general Yue Fei, who is said to have taught it to his soldiers. That is legend, but the set is real and old, and in 2003 China's sports authority standardised the version taught in parks today. Each movement has a line of verse naming what it is for.",
        ],
        {"first_week": "Most people find the sequence itself the hard part. By the fourth or fifth day the order stops needing thought.",
         "first_month": "Shoulders and upper back often feel less held. The set starts to feel like a single movement in eight parts."},
        ["Rushing the 'Draw the Bow' movement so the breath cannot keep up.", "Locking the knees in the standing movements.", "Turning the whole body in 'Wise Owl' instead of only the head and neck."],
        ["sanjiao", "qi", "dantian"],
        BROCADE_VERSE,
    ),
    "wu-qin-xi": _l(
        "五禽戲", "wǔ qín xì", "The play of the five animals: tiger, deer, bear, monkey, crane.",
        [
            "Hua Tuo was the most famous physician of the late Han dynasty, remembered for operating with anaesthesia centuries before anyone else. His biography says he taught his student Wu Pu a set of movements imitating five animals, and that Wu Pu, practising it, lived past ninety with sharp eyes and good teeth.",
            "Each animal has a character. The tiger is strength, the deer is ease, the bear is weight, the monkey is quickness and the crane is balance. The word 'play' is meant: it should not feel like a drill.",
        ],
        {"first_week": "The crane is usually the humbling one: balance on one leg wobbles. That is normal.",
         "first_month": "You start to feel the different characters rather than just doing shapes. The monkey and the tiger often become favourites."},
        ["Making every animal the same speed.", "Gripping the floor with the toes in the crane; soften the standing knee instead.", "Forgetting the face. The animals are played with the eyes too."],
        ["daoyin", "qi"],
        HUA_TUO,
    ),
    "shun-hu-xi": _l(
        "順呼吸", "shùn hū xī", "Breathing that follows its own course.",
        [
            "Most Daoist breath work begins by not changing the breath at all. 'Shun' means to go along with, the way a boat goes with the current. You watch the breath as it is until it settles by itself.",
            "The model is the infant, who breathes into the whole body without being taught. The Daodejing asks whether an adult can return to that softness.",
        ],
        {"first_week": "The breath is usually shallower and quicker than you expected. Watching it is enough to slow it.",
         "first_month": "You start to catch yourself holding your breath during the day, at the screen or in traffic, and let it go."},
        ["Trying to make the breath 'good'. The practice is to leave it alone.", "Sitting so upright that the belly cannot move."],
        ["tuna", "qi"],
        DAODEJING_INFANT,
    ),
    "abdominal-breathing": _l(
        "腹式呼吸", "fù shì hū xī", "Breathing with the belly.",
        [
            "In belly breathing the diaphragm does the work, so the abdomen rises on the in-breath and falls on the out-breath while the chest stays quiet. In the Daoist books this is the first step in moving the breath down toward the lower dantian.",
            "Zhuangzi contrasts the true person, whose breath reaches down to the heels, with ordinary people who breathe from the throat. Belly breathing is the first stretch of that road.",
        ],
        {"first_week": "The chest wants to join in. A hand on the belly and a hand on the chest shows you which is moving.",
         "first_month": "Belly breathing starts to happen on its own when you lie down at night."},
        ["Pushing the belly out with the muscles instead of letting the breath fill it.", "Breathing in too much; a normal breath, placed lower, is the whole idea."],
        ["dantian", "tuna", "qi"],
        ZHUANGZI_HEELS,
    ),
    "long-breath": _l(
        "長息", "cháng xī", "The long breath.",
        [
            "Once the breath has settled low, the Daoist manuals lengthen it: slow, fine and even, so that, in a phrase often repeated, a feather held under the nose would not stir.",
            "The point is never to strain. A long breath that is forced is a held breath, and the old texts warn against holding it.",
        ],
        {"first_week": "The out-breath lengthens more easily than the in-breath. Let it.",
         "first_month": "Five or six breaths a minute can begin to feel natural, without counting."},
        ["Holding at the top or bottom of the breath.", "Counting so hard that the counting becomes the practice."],
        ["tuna", "qi", "dantian"],
        ZHUANGZI_HEELS,
    ),
    "zhan-zhuang": _l(
        "站樁", "zhàn zhuāng", "Standing like a post.",
        [
            "Zhan zhuang means standing still in a held shape, usually arms rounded as though hugging a tree, for minutes at a time. It was kept for centuries as a quiet foundation in the internal martial arts.",
            "In the twentieth century the teacher Wang Xiangzhai made it the centre of his art, Yiquan, and brought it into hospitals and parks. The Huangdi Neijing describes the sages of antiquity 'standing alone, guarding the spirit'.",
        ],
        {"first_week": "The shoulders and thighs tire early, and a little trembling is common. Rest when they do. There is nothing to win by pushing through.",
         "first_month": "The same five minutes become restful. Many people describe the stance as feeling 'filled in'."},
        ["Locking the knees.", "Letting the shoulders creep up toward the ears.", "Holding the breath to stay in it longer."],
        ["qi", "dantian", "shen"],
        NEIJING_STANDING,
    ),
    "jinggong": _l(
        "靜功", "jìng gōng", "The work of stillness.",
        [
            "Jinggong is the still half of Daoist practice, the counterpart to movement (dong gong). It is usually done seated, the body upright and relaxed, attention resting rather than gripping.",
            "The Daodejing's sixteenth chapter is the classic instruction: reach emptiness, keep stillness, and watch all things rise and return.",
        ],
        {"first_week": "The mind is busier than you thought. Noticing that is the practice working, not failing.",
         "first_month": "There are short gaps where nothing needs doing. They grow."},
        ["Trying to stop thoughts.", "Slumping. Upright and soft is the posture."],
        ["jingzuo", "shen", "wuwei"],
        DAODEJING_STILL,
    ),
    "yangsheng-diet": _l(
        "養生飲食", "yǎng shēng yǐn shí", "Eating to nourish life.",
        [
            "Yangsheng, 'nourishing life', is the oldest Chinese word for what we now call wellbeing. Food sits at its centre, judged less by nutrients than by warmth, season and measure.",
            "The Huangdi Neijing's first chapter says the long-lived ancients 'ate and drank in measure'. Later writers added simple rules still heard in China: eat warm, eat to about seventy per cent full, and eat for the season.",
        ],
        {"first_week": "Stopping before full is the hardest rule to keep. Noticing is the first step.",
         "first_month": "Many people find the afternoon slump smaller when lunch is warm and lighter."},
        ["Treating it as a diet with forbidden foods. It is about measure and timing.", "Cold drinks with every meal, which the tradition warns against more than anything."],
        ["yangsheng", "yinyang"],
        NEIJING_MEASURE,
    ),
    "sleep-hygiene": _l(
        "睡眠養生", "shuì mián yǎng shēng", "Nourishing life through sleep.",
        [
            "The Daoist day follows the sun. The hours before midnight were thought to be when yin is strongest and rest is deepest, so going to bed before eleven appears again and again in yangsheng writing.",
            "The same chapter of the Huangdi Neijing that praises eating in measure praises 'rising and resting at regular hours', and the next chapter adjusts bedtime and waking to each season.",
        ],
        {"first_week": "A regular bedtime is harder than an early one. Keep the time the same first.",
         "first_month": "Waking before the alarm becomes common."},
        ["A late, heavy dinner.", "Screens in bed, the modern version of what the old texts called over-stimulating the spirit."],
        ["yangsheng", "yinyang", "shen"],
        NEIJING_MEASURE,
    ),
    "seasonal-living": _l(
        "四時養生", "sì shí yǎng shēng", "Living by the four seasons.",
        [
            "The second chapter of the Huangdi Neijing gives a complete rhythm for the year: in spring rise early and walk; in summer rise early and do not resent the long days; in autumn go to bed early with the chickens; in winter go to bed early and rise late, waiting for the sun.",
            "Behind it is a simple idea: a person is part of the world and does better moving with it than against it.",
        ],
        {"first_week": "You notice how far modern days drift from the light outside.",
         "first_month": "Small seasonal changes, earlier nights in autumn and warmer food in winter, feel natural rather than imposed."},
        ["Following the advice for the wrong hemisphere's season.", "Treating it as rules rather than as attention to the weather and light."],
        ["yinyang", "yangsheng"],
        SPRING_WALK,
    ),
    "jing-conservation": _l(
        "保精", "bǎo jīng", "Keeping the essence.",
        [
            "Jing is the first of the Three Treasures: the deep reserve a person is born with and spends over a life. Daoist texts compare it to the oil in a lamp. Overwork, exhaustion, too little sleep and every kind of excess burn it faster.",
            "Classical writings discuss sexual restraint here at length, but the wider teaching is about not living at full stretch all the time.",
        ],
        {"first_week": "You start to see where energy leaks: late nights, scrolling, overcommitting.",
         "first_month": "Rest stops feeling like laziness."},
        ["Reading it as moralising. It is an economy, not a sin list.", "Trading sleep for practice."],
        ["jing", "qi", "shen", "sanbao"],
        NEIJING_CALM,
    ),
    "meridian-qigong": _l(
        "經絡氣功", "jīng luò qì gōng", "Qigong along the channels.",
        [
            "Chinese medicine maps the body as a network of channels (jingluo) along which qi is said to move. They are a traditional model rather than structures you can dissect, and acupuncture points sit along them.",
            "Channel qigong traces those lines with the hands and with attention, patting, stroking and stretching along arms, legs and torso.",
        ],
        {"first_week": "Patting the arms and legs leaves them warm and tingling.",
         "first_month": "You learn the routes by feel and can do a short version anywhere."},
        ["Patting hard. Light and brisk is enough.", "Rushing the routes so the attention cannot follow."],
        ["jingluo", "qi"],
        LINGSHU_CHANNELS,
    ),
    "deep-body-awareness": _l(
        "聽", "tīng", "Listening.",
        [
            "Ting means listening, and here it means listening inward: to sensation, temperature, pulse and breath, without changing anything.",
            "Zhuangzi's 'fasting of the heart-mind' describes three depths of listening: with the ears, with the heart-mind, and finally with qi. The deepest kind is open and empty, waiting on things.",
        ],
        {"first_week": "Some parts of the body are easy to feel and some are silent. That map is useful.",
         "first_month": "Tension is noticed earlier in the day, before it becomes a headache or a sore neck."},
        ["Looking for special sensations.", "Fixing whatever you find. Listening comes first."],
        ["xin", "qi", "shen"],
        ZHUANGZI_LISTEN,
    ),
    "dantian-breathing": _l(
        "丹田", "dān tián", "The cinnabar field.",
        [
            "The lower dantian, a few fingers below the navel and in toward the spine, is the centre of gravity of Daoist practice. Its name, 'cinnabar field', comes from alchemy: cinnabar was the red mineral of the elixir, and the field is where the inner elixir was to be grown.",
            "Resting the attention and the breath there is the root practice of neidan, the inner alchemy that the Daoists developed from the Tang dynasty on.",
        ],
        {"first_week": "Most people feel nothing in particular, or warmth. Either is fine.",
         "first_month": "Attention returns to the belly more easily, and the breath goes with it."},
        ["Pressing down with the abdominal muscles.", "Concentrating so hard that the forehead tenses. The attention rests; it does not stare."],
        ["dantian", "neidan", "qi"],
        None,
    ),
    "microcosmic-orbit": _l(
        "小周天", "xiǎo zhōu tiān", "The small heavenly circuit.",
        [
            "In the inner alchemy tradition, attention travels a loop: up the spine along the governing vessel (du mai) to the crown, and down the front along the conception vessel (ren mai) back to the dantian. It is called the small heavenly circuit because it mirrors the daily turn of the sky.",
            "It was traditionally taught only after the foundation of breath and dantian work, often over years. Here it is offered to read about. It is best learned from a teacher in person.",
        ],
        {"first_week": "Traditionally the first weeks were spent on quiet sitting alone, with no route to follow.",
         "first_month": "Students were expected to stay with that for a hundred days or more before anything was added."},
        ["Learning it from a book, a video or an app.", "Forcing sensations to move. The old schools had a name for what follows, zou huo ru mo, usually translated as 'qi deviation'."],
        ["renmai", "dumai", "neidan", "dantian"],
        None,
    ),
    "three-treasures": _l(
        "三寶", "sān bǎo", "The Three Treasures: essence, qi and spirit.",
        [
            "Jing, qi and shen are the Daoist account of a living person: essence is the deep reserve, qi the moving energy, and shen the bright awareness that looks out of the eyes. Practice was described as refining each into the next.",
            "The model is traditional, not physiological. It is still a remarkably practical way to ask what you are spending, what you are moving, and what you are paying attention to.",
        ],
        {"first_week": "The three words become a quick check-in: tired, scattered or dull.",
         "first_month": "You can tell which one a given day needs: rest, movement or stillness."},
        ["Treating the treasures as body parts.", "Skipping straight to spirit work while exhausted."],
        ["jing", "qi", "shen", "sanbao"],
        NEIJING_CALM,
    ),
    "extended-sitting": _l(
        "靜坐", "jìng zuò", "Quiet sitting.",
        [
            "Long quiet sitting was practised by Daoists and later Confucian scholars alike. Zhuangzi's 'sitting and forgetting', in which the body and cleverness drop away, is the oldest description.",
            "Length matters less than continuity. Half an hour is long. Anything beyond it is better done with a teacher you can talk to.",
        ],
        {"first_week": "Restlessness often comes in the middle of a longer sit. If it is only restlessness, it tends to ease. If it is distress, stop.",
         "first_month": "The end of the sit comes sooner than expected."},
        ["Sitting through pain to prove something. Change posture quietly.", "Starting long. Build up from shorter sits."],
        ["jingzuo", "wuwei", "shen"],
        ZHUANGZI_FORGET,
    ),
    "micro-kou-chi": _l(
        "叩齒", "kòu chǐ", "Knocking the teeth.",
        [
            "Lightly clicking the back teeth together is one of the most repeated small practices in Chinese health writing, from Ge Hong in the fourth century to the Tang physician Sun Simiao.",
            "A folk saying keeps it alive: knock the teeth three hundred and sixty times morning and evening, and at seventy or eighty they will not fall out. Today it is mostly a way to wake the face and jaw, and it is traditionally followed by Yan Jin.",
        ],
        {"first_week": "The jaw notices how often it clenches.",
         "first_month": "It becomes a habit for waiting moments."},
        ["Biting hard. The taps are light.", "Doing it with a sore or loose tooth."],
        ["jinye"],
        {"zh": "朝暮叩齒三百六，七老八十牙不落。",
         "en": "Knock the teeth three hundred and sixty times morning and evening, and at seventy or eighty they will not fall out.",
         "source": "Traditional folk saying"},
    ),
    "micro-yan-jin": _l(
        "咽津", "yàn jīn", "Swallowing the fluid.",
        [
            "Daoist writers prized saliva, calling it the jade fluid or the sweet dew, and swallowing it slowly in three parts appears in health manuals from Ge Hong's Baopuzi onward.",
            "Its practical side is simple: a slow swallow is calming, and it is done right after Kou Chi, when the mouth is already awake.",
        ],
        {"first_week": "Swallowing slowly is surprisingly hard to do on purpose.",
         "first_month": "It becomes a two-second pause you can take anywhere."},
        ["Rushing the swallow in one gulp."],
        ["jinye"],
    ),
    "micro-laogong": _l(
        "勞宮", "láo gōng", "The Palace of Toil, the point in the centre of the palm.",
        [
            "Laogong is the acupuncture point where the middle finger touches the palm when you make a fist. Rubbing the palms until they are warm, then resting them over the eyes or face, opens many qigong sets.",
            "Its name, 'palace of toil', comes from the hand's work. Warming it is a way to begin any practice by arriving in the body.",
        ],
        {"first_week": "The heat from twenty seconds of rubbing surprises people.",
         "first_month": "Warm palms on the eyes becomes a reflex after screen work."},
        ["Rubbing so hard the skin burns.", "Skipping the pause after; the resting is half the practice."],
        ["laogong", "jingluo"],
    ),
    "micro-eye-rest": _l(
        "熨目遠眺", "yùn mù yuǎn tiào", "Warming the eyes, then gazing far.",
        [
            "Sun Simiao, the Tang physician, listed long close reading and night work among the things that wear out the eyes. Warming them with the palms and then looking into the distance is the traditional counter.",
            "Since 1963 Chinese schoolchildren have done a daily set of eye exercises in class, a modern descendant of the same idea.",
        ],
        {"first_week": "The first distant look after screen work is often blurry for a second.",
         "first_month": "Twenty seconds of distance becomes a habit at the window."},
        ["Pressing on the eyeballs. The palms cup the eyes without touching them."],
        ["laogong"],
    ),
    "micro-wise-owl": _l(
        "五勞七傷往後瞧", "wǔ láo qī shāng wǎng hòu qiáo", "For the five strains and seven injuries, look behind you.",
        [
            "This is the fourth of the Eight Brocades, taken out of the set and done seated. The head turns slowly to look behind while the shoulders stay still.",
            "The 'five strains and seven injuries' are an old Chinese list of the ways a life wears a body down, from too much sitting to too much worry.",
        ],
        {"first_week": "One side usually turns further than the other.",
         "first_month": "The neck is quieter at the end of a desk day."},
        ["Turning the shoulders with the head.", "Forcing the last few degrees."],
        ["qi"],
        OWL_VERSE,
    ),
    "micro-dantian-breaths": _l(
        "意守丹田", "yì shǒu dān tián", "Keeping the attention at the dantian.",
        [
            "Three slow breaths with the attention below the navel is the smallest version of dantian practice. It needs no posture, no time and no privacy.",
            "The cinnabar field is where the Daoist alchemists located the root of life. Here it is simply a place to put the breath for a moment.",
        ],
        {"first_week": "Three breaths feels too short to matter. Then you start doing it while the kettle boils.",
         "first_month": "It becomes the quickest way back to the body in a busy day."},
        ["Taking huge breaths. Ordinary breaths, placed low."],
        ["dantian", "qi"],
    ),
    "otg-xing-gong": _l(
        "行功", "xíng gōng", "Walking practice.",
        [
            "Xingqi, 'moving the qi', appears in manuscripts buried in the second century BCE at Mawangdui and Zhangjiashan. Walking with attention is one of its simplest forms.",
            "The Huangdi Neijing's advice for spring is to take long, unhurried steps around the courtyard. A pavement will do.",
        ],
        {"first_week": "Walking slowly on purpose feels odd in public. Walking at normal pace with attention does not.",
         "first_month": "Commutes stop being dead time."},
        ["Walking with the eyes on the phone."],
        ["qi", "tuna"],
        SPRING_WALK,
    ),
    "otg-breath-and-step": _l(
        "步息", "bù xī", "Step and breath together.",
        [
            "Matching breath to steps, so many steps in and so many out, is a staple of walking qigong and of every tradition of walking meditation.",
            "The count gives the mind a job and lets the breath slow without effort.",
        ],
        {"first_week": "The count slips. Starting again is the practice.",
         "first_month": "Breath and step lock together without counting."},
        ["Stretching the count until you are short of breath."],
        ["tuna", "qi"],
        SPRING_WALK,
    ),
    "otg-standing-in-transit": _l(
        "站樁", "zhàn zhuāng", "Standing like a post, on the train.",
        [
            "A small version of zhan zhuang for queues, platforms and standing carriages: knees soft, weight even, crown light.",
            "The Huangdi Neijing's sages 'stood alone guarding the spirit'. A bus stop is not the mountains, but the posture is the same.",
        ],
        {"first_week": "You notice how often you stand on one leg with the hip pushed out.",
         "first_month": "Waiting becomes a few minutes of practice."},
        ["Locking the knees on a moving train. Keep them soft and hold on."],
        ["qi", "shen"],
        NEIJING_STANDING,
    ),
    "otg-wang-yuan": _l(
        "望遠", "wàng yuǎn", "Gazing into the distance.",
        [
            "Looking far away rests the focusing muscles of the eye. It is the second half of the classical eye care that Sun Simiao recommended, and it is still taught to Chinese schoolchildren.",
            "It is also an old painter's habit: in a shanshui landscape the eye always has somewhere far to go.",
        ],
        {"first_week": "The far horizon takes a moment to come into focus.",
         "first_month": "You look up from the screen more often without being reminded."},
        ["Staring. Let the gaze be soft and wide."],
        ["shen"],
    ),
}


GLOSSARY = [
    {"term_id": "qi", "hanzi": "氣", "pinyin": "qì", "term": "Qi",
     "body": "Breath, vapour, energy. The word covers the air you breathe and the sense of aliveness that moves through the body. In Chinese thought it is what everything is made of, condensing and dispersing. It is a traditional concept, not a measurable substance."},
    {"term_id": "jing", "hanzi": "精", "pinyin": "jīng", "term": "Jing",
     "body": "Essence: the deep reserve a person is born with, slowly spent across a life. The first of the Three Treasures."},
    {"term_id": "shen", "hanzi": "神", "pinyin": "shén", "term": "Shen",
     "body": "Spirit or awareness: the brightness in the eyes and the clarity of the mind. The third of the Three Treasures."},
    {"term_id": "sanbao", "hanzi": "三寶", "pinyin": "sān bǎo", "term": "The Three Treasures",
     "body": "Jing, qi and shen, essence, energy and spirit. Practice is described as conserving the first, moving the second and brightening the third."},
    {"term_id": "dantian", "hanzi": "丹田", "pinyin": "dān tián", "term": "Dantian",
     "body": "Cinnabar field. Usually the lower dantian, a few fingers below the navel and in toward the spine, the body's centre in Daoist practice. Upper and middle dantian are at the brow and the chest."},
    {"term_id": "daoyin", "hanzi": "導引", "pinyin": "dǎo yǐn", "term": "Daoyin",
     "body": "Guiding and pulling: the ancient name for Chinese health movement, recorded on silk in 168 BCE. Qigong is its modern descendant."},
    {"term_id": "tuna", "hanzi": "吐納", "pinyin": "tǔ nà", "term": "Tu na",
     "body": "Expelling and taking in: breathing out the old and in the new. The classical name for breath practice."},
    {"term_id": "yangsheng", "hanzi": "養生", "pinyin": "yǎng shēng", "term": "Yangsheng",
     "body": "Nourishing life. The whole tradition of everyday longevity care: food, sleep, movement, seasons and temperament."},
    {"term_id": "neidan", "hanzi": "內丹", "pinyin": "nèi dān", "term": "Neidan",
     "body": "Inner alchemy. Instead of brewing an elixir from minerals, the practitioner 'refines' the Three Treasures within the body through breath and attention. Developed from the Tang dynasty onward."},
    {"term_id": "sanjiao", "hanzi": "三焦", "pinyin": "sān jiāo", "term": "Triple Burner",
     "body": "A Chinese medical idea of the body's three regions, chest, upper abdomen and lower abdomen, seen as one system of warmth and passage. The first Brocade is said to put it in order."},
    {"term_id": "jingluo", "hanzi": "經絡", "pinyin": "jīng luò", "term": "Channels",
     "body": "The network of pathways along which qi is said to move in Chinese medicine. A traditional map, not a set of anatomical vessels."},
    {"term_id": "renmai", "hanzi": "任脈", "pinyin": "rèn mài", "term": "Ren mai",
     "body": "The conception vessel, running up the front midline of the body. Half of the small heavenly circuit."},
    {"term_id": "dumai", "hanzi": "督脈", "pinyin": "dū mài", "term": "Du mai",
     "body": "The governing vessel, running up the spine to the crown. The other half of the small heavenly circuit."},
    {"term_id": "laogong", "hanzi": "勞宮", "pinyin": "láo gōng", "term": "Laogong",
     "body": "Palace of Toil: the point at the centre of the palm, where the middle finger lands when you make a fist."},
    {"term_id": "jinye", "hanzi": "津液", "pinyin": "jīn yè", "term": "Jinye",
     "body": "The body's fluids, and in Daoist writing especially saliva, called the jade fluid."},
    {"term_id": "xin", "hanzi": "心", "pinyin": "xīn", "term": "Xin",
     "body": "Heart-mind. Classical Chinese does not separate thinking from feeling; xin is both."},
    {"term_id": "wuwei", "hanzi": "無為", "pinyin": "wú wéi", "term": "Wu wei",
     "body": "Not forcing. Acting without strain, the way water finds its level. Central to the Daodejing."},
    {"term_id": "jingzuo", "hanzi": "靜坐", "pinyin": "jìng zuò", "term": "Jing zuo",
     "body": "Quiet sitting: the Chinese practice of seated stillness, shared by Daoists and later Confucian scholars."},
    {"term_id": "yinyang", "hanzi": "陰陽", "pinyin": "yīn yáng", "term": "Yin and yang",
     "body": "Originally the shady and sunny sides of a hill. Two complementary phases of everything: rest and activity, night and day, cool and warm."},
]
