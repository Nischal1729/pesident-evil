/**
 * Every spoken line of the campaign: id → speaker and text. The audio build renders each to public/audio/vo/<id>.mp3 and
 * fills in `dur` (vo.json); without audio the subtitle shows for a time that fits its length.
 */
export type Speaker = 'meera' | 'kamath' | 'basavaraj' | 'rahul' | 'ananya' | 'manjunath' | 'leela' | 'shanthamma' | 'zoya' | 'kiran' | 'proctor' | 'pa';
export const SPEAKERS: Record<Speaker, { name: string; color: string; radio: boolean }> = {
  meera: { name: 'Meera (campus radio)', color: '#f2b233', radio: true },
  kamath: { name: 'Dr. Kamath', color: '#8fd0c4', radio: true },
  basavaraj: { name: 'Basavaraj', color: '#f0d24a', radio: true },
  rahul: { name: 'Rahul', color: '#7fb0ff', radio: false },
  ananya: { name: 'Ananya', color: '#ff9d8a', radio: false },
  manjunath: { name: 'Manjunath', color: '#a9b8e8', radio: false },
  leela: { name: 'Sister Leela', color: '#ffffff', radio: false },
  shanthamma: { name: 'Shanthamma', color: '#e8a0c0', radio: false },
  zoya: { name: 'Zoya', color: '#a5c48a', radio: false },
  kiran: { name: 'Kiran', color: '#c0a5ff', radio: false },
  proctor: { name: 'The Proctor', color: '#e5484d', radio: false },
  pa: { name: 'Public address', color: '#5fc7c0', radio: true },
};
export interface Line { who: Speaker; text: string }

export const SCRIPT: Record<string, Line> = {
  // ---------------------------------------------------------------- 1 Last Bell
  pa_jingle: { who: 'pa', text: 'Smriti Plus. Never forget again. A free gift from Chhatri Life Sciences, proud sponsors of your future.' },
  c1_hello: { who: 'meera', text: "Hello? Testing. This is Meera, campus radio, ninety point four. If anyone is still alive near the main gate, wave. I can see the gate camera." },
  c1_brief: { who: 'meera', text: "Okay. Good. Short version: everyone who drank those free Smriti cans this morning has stopped being a person, and about fifty of them are walking down the Ring Road towards you." },
  c1_rahul: { who: 'rahul', text: 'I told you those cans tasted like a lab accident.' },
  c1_gate: { who: 'manjunath', text: 'Main gate is still standing. Keep them off the bars and it will stand longer. You can shoot through.' },
  c1_more: { who: 'ananya', text: 'That was the easy batch. Look at the road.' },
  c1_repair: { who: 'meera', text: "There's a bigger group right behind them. Fix the gate while you can." },
  c1_brute: { who: 'meera', text: "Wait. What is that? Something very big is coming, and it's not slowing down for the gate." },
  c1_fall: { who: 'manjunath', text: 'The gate is gone! Leave it! Inside, inside, go to the G J B lobby!' },
  c1_run: { who: 'meera', text: "Golden Jubilee Block, east entrance, ground floor. I'm opening it for you. Run!" },
  c1_lobby: { who: 'meera', text: "I've got you on the lobby camera. There's a student lounge up the stairs, second floor. We use it on exam nights. Nothing gets in there unless you let it." },
  c1_lounge: { who: 'meera', text: 'Welcome to the safest room on campus. Sit down for a second. You earned it.' },
  // ---------------------------------------------------------------- 2 Load Shedding
  c2_dark: { who: 'meera', text: "And there go the lights. The whole campus was on the backup line, and the backup line just died. No lights, no electric doors, no transmitter." },
  c2_plan: { who: 'meera', text: "There's a diesel generator in the two-wheeler parking, lower level. It's empty, obviously. You'll need two cans of diesel. The drivers hide theirs all over the place." },
  c2_rahul: { who: 'rahul', text: 'Of course they do.' },
  c2_torch: { who: 'ananya', text: 'Torches on. And maybe walk. The ones standing around in the dark have not noticed us yet.' },
  c2_can1: { who: 'meera', text: "That's one can. One more and that generator has no excuse." },
  c2_can2: { who: 'meera', text: 'Two. Now the lower parking. In from the lawn side.' },
  c2_start: { who: 'manjunath', text: 'This generator is older than me. Give it one minute, it will wake up. Everything else will also wake up.' },
  c2_loud: { who: 'meera', text: "That is very loud. Everything on that side of campus can hear it. Hold on until it settles!" },
  c2_on: { who: 'meera', text: 'Yes! Lights! I have lights! I have a kettle! Sorry. You did it.' },
  c2_back: { who: 'meera', text: "Doors are live, the counters are live and my transmitter is warming up. Come back to the lounge and stock up. Then we talk about leaving." },
  // ---------------------------------------------------------------- 3 Open Electives
  c3_plan: { who: 'meera', text: "Here's the plan. The college buses are still in the bay. One of them is going to drive out of here with everyone who can still walk. For that, we need three things." },
  c3_bus: { who: 'meera', text: "One. Basavaraj, the driver, locked himself in the food court store. And the bus needs a battery." },
  c3_lab: { who: 'meera', text: "Two. Doctor Kamath is stuck in the B E block labs. He says he can make something that hurts them. He also says please hurry." },
  c3_air: { who: 'meera', text: "Three. Get me on air. If I can broadcast from the M R D auditorium, every survivor on campus will know where the bus is. So will everything else, but one problem at a time." },
  c3_any: { who: 'meera', text: 'Any order you like. Think of it as open electives.' },
  c3_two: { who: 'meera', text: "One down, two to go. I'm counting nine people in the lounge now. They keep asking if you're real." },
  c3_one: { who: 'meera', text: 'One left. Then we are leaving this place, and I am never complaining about the Ring Road again.' },
  // Bio Lab
  lab_hello: { who: 'kamath', text: "Hello? Is somebody there? This is Kamath, Biotechnology, second floor. The lab is on card access, and my card is with my assistant. My assistant is... no longer assisting." },
  lab_card: { who: 'kamath', text: "He was wearing a white coat. Ground floor, I think. Please be quick with him." },
  lab_got: { who: 'kamath', text: 'You have it? Thank God. I need three culture samples from the cold boxes. One on each floor. I was moving them when it started.' },
  lab_s1: { who: 'kamath', text: "That's one. Keep it upright. No, the other upright." },
  lab_s2: { who: 'kamath', text: 'Two. You are better than most of my project students.' },
  lab_s3: { who: 'kamath', text: 'All three! Put them in the centrifuge and start it. It takes about a minute. And, ah, it vibrates.' },
  lab_spin: { who: 'kamath', text: 'They hate that sound. I also hate that sound. Keep them away from the machine!' },
  lab_done: { who: 'kamath', text: "It worked. It actually worked. One dose each, in the arm. If you go down, it will bring you back. Once. And coat your bullets with the rest. The big one will not like it." },
  lab_truth: { who: 'kamath', text: "Smriti Plus was never a memory drink. The company's own paper says it overwrites. I signed as second author. I thought it was a formality." },
  // On Air
  air_hello: { who: 'meera', text: "I'm behind the glass above the auditorium. I can hear them in the seats. Three breakers first: lobby, first floor, then the atrium. In that order, or it trips." },
  air_trip: { who: 'meera', text: 'It tripped. From the top: lobby, first floor, atrium.' },
  air_ready: { who: 'meera', text: "That's all three. The desk is on the stage. Push everything up that goes up." },
  air_live: { who: 'meera', text: 'This is Meera on ninety point four. If you can hear this, you are not alone. The last college bus leaves from the main bay before sunrise. Come when you hear the horn.' },
  air_hold: { who: 'meera', text: "It's working! It's working on them too. They're coming in through every door. Give me one minute on air!" },
  air_proctor: { who: 'proctor', text: 'Silence... in the hall.' },
  air_who: { who: 'meera', text: "Who is that? He was invigilating in here this morning. He drank a whole crate. Get out of there, he does not go down!" },
  air_done: { who: 'meera', text: "The message is out, on a loop. People are answering. People are alive! I've also wired the campus sirens. Set one off and they'll all go and look at it." },
  // Bus Pass
  bus_hello: { who: 'basavaraj', text: 'Who is it? If you are a zombie, go away. If you are human, bring water.' },
  bus_door: { who: 'basavaraj', text: 'The door is blocked from outside. Somebody put the whole canteen in front of it.' },
  bus_free: { who: 'basavaraj', text: 'Thank you, thank you! Basavaraj, twenty-two years driving, not one accident. Today I reversed over six of them. Does that count?' },
  bus_batt: { who: 'basavaraj', text: 'My bus is fine, only the battery is dead. I kept a new one somewhere behind F block. Or by the computing lab. One of those.' },
  bus_got: { who: 'basavaraj', text: "That's the one! Careful, heavy. I will walk to the bay along the wall. They never look at the wall." },
  // the Proctor hunting
  hunt_first: { who: 'meera', text: "He's out. The big one. He's walking around campus like he's taking attendance. You can't kill him, not yet. Hurt him enough and he leaves. Or just don't be there." },
  pr_time: { who: 'proctor', text: 'Time... is up.' },
  pr_card: { who: 'proctor', text: 'Show me... your I D card.' },
  pr_talk: { who: 'proctor', text: 'No... talking.' },
  pr_late: { who: 'proctor', text: 'You... are late.' },
  // ---------------------------------------------------------------- 4 Re-evaluation
  c4_ready: { who: 'meera', text: "That's everything. Driver, serum, broadcast. There are twenty-three people in this lounge and one bathroom. We move before sunrise." },
  c4_quad: { who: 'meera', text: "One problem. He's in the middle of the Quad. Just standing there in the rain, facing the bus bay. We can't take people past him." },
  c4_kamath: { who: 'kamath', text: 'With the serum in your rounds, he can be hurt. When he stops to breathe, that is the moment.' },
  c4_bags: { who: 'proctor', text: 'All bags... at the front.' },
  c4_half: { who: 'ananya', text: "He's slowing down! No. No, he's not. He's angry." },
  c4_dead: { who: 'meera', text: "Is he... he's not getting up. He is not getting up!" },
  c4_rahul: { who: 'rahul', text: 'Pens down.' },
  // ---------------------------------------------------------------- 5 Last Bus
  c5_grey: { who: 'meera', text: "The sky's going grey. Everyone, down to the bay. Fit the parts, start the bus, and keep them off it while people get in!" },
  c5_parts: { who: 'basavaraj', text: 'Battery at the front, fuse box on the side, air line at the back. Two minutes. I am helping by not getting in the way.' },
  c5_alive: { who: 'basavaraj', text: "She's alive! Everybody walk with me. I will go slow, you clear the road. I can't see anything through this glass." },
  c5_near: { who: 'meera', text: 'Stay close to the bus. He only drives if he can see you.' },
  c5_block: { who: 'basavaraj', text: 'Road is blocked! Somebody move that thing!' },
  c5_gate: { who: 'meera', text: "That's the main gate. That's the Ring Road. Go, go, go!" },
  end_meera: { who: 'meera', text: 'This is Meera, ninety point four, broadcasting from a moving bus. The time is two minutes past six. Attendance: everyone who made it.' },
  end_bus: { who: 'basavaraj', text: 'Next stop, anywhere.' },
  // ---------------------------------------------------------------- rescues
  leela_hi: { who: 'leela', text: "I have bandages, antiseptic and no patience. Get me out and I'll set up in your lounge." },
  leela_ok: { who: 'leela', text: 'Good. Now stop bleeding on my shoes.' },
  shanta_hi: { who: 'shanthamma', text: 'You children have eaten? No? Then open this door.' },
  shanta_ok: { who: 'shanthamma', text: 'I will run the counters. Half price for whoever opened that door.' },
  zoya_hi: { who: 'zoya', text: 'Cadet Under Officer Zoya. I counted forty-one outside this door. How many did you get?' },
  zoya_ok: { who: 'zoya', text: 'Grenades and bottles are on me. See you upstairs.' },
  kiran_hi: { who: 'kiran', text: "You found me! I was building a robot. The robot is fine. I'm also fine. Mostly." },
  kiran_ok: { who: 'kiran', text: 'Bring me scrap and I can make your guns illegal in more states.' },
  // ---------------------------------------------------------------- squad calls
  sq_horde1: { who: 'ananya', text: 'Here they come!' },
  sq_horde2: { who: 'rahul', text: 'That is a lot of footsteps.' },
  sq_horde3: { who: 'manjunath', text: 'Stay together! Backs to the wall!' },
  sq_scream: { who: 'ananya', text: 'Screamer! Shut it up!' },
  sq_bloat: { who: 'rahul', text: "Don't let the round one near us." },
  sq_spit: { who: 'manjunath', text: 'That one is spitting. Keep moving!' },
  sq_riot: { who: 'manjunath', text: 'Helmet on that one. Take it off him.' },
  sq_proctor: { who: 'rahul', text: "It's him. It's him. Walk away. Walk away fast." },
  sq_quiet: { who: 'ananya', text: 'I liked it better when it was loud.' },
};

/** Seconds a line takes when no recording exists. */
export const lineSeconds = (id: string, dur?: number): number => dur ?? Math.max(1.6, (SCRIPT[id]?.text.length ?? 20) / 14.5 + 0.4);

/** Found files (RE-style): short, dated by hand, each says something a player can use or feel. */
export interface Note { title: string; from: string; text: string }
export const NOTES: Record<string, Note> = {
  n01: { title: 'Fest flyer', from: 'Chhatri Life Sciences', text: 'FREE SMRITI+ FOR EVERY STUDENT!\nOne can = one semester remembered.*\n\n*Side effects may include thirst, mild confusion, loss of interest in friends.' },
  n02: { title: 'Gate register', from: 'Security cabin', text: '7:40 Sponsor truck in, 400 cartons.\n9:15 Sponsor truck out. Driver would not take a can himself. Asked why. He said "company policy".\n11:30 First fainting case. 11:50 Eleven cases. 12:05 stopped writing.' },
  n03: { title: 'Exam seating chart', from: 'MRD auditorium', text: 'Invigilator: absent, replaced by Mr. ——.\nScribbled below: he had a full crate under the desk. "To stay sharp." He never sat down once. Nobody dared to ask for extra sheets.' },
  n04: { title: 'Lab notebook, p. 41', from: 'BE block', text: 'Mice given S+ solve the maze in 9 seconds. On day 3 they solve it in 4.\nOn day 5 they no longer look for the exit. They look for the other mice.' },
  n05: { title: 'Unsent email', from: 'Dr. Kamath', text: 'I must ask that my name be removed. The compound does not strengthen memory, it overwrites it with one instruction. I believe the instruction is hunger.\n\n(Draft saved 08:12. Never sent.)' },
  n06: { title: 'Sticky note on a scooter', from: 'Parking', text: 'Uncle whoever keeps borrowing petrol: I KNOW.\nDiesel cans are the drivers\', they hide them near the buses, the lawn wall and the food point. Take theirs.' },
  n07: { title: 'Canteen account book', from: 'South Thindies', text: '12 dosa, 9 coffee, 40 cans of that blue drink FREE.\nFree things are never free. Told the girls not to touch it. They are all fine. We are locking the shutters now.' },
  n08: { title: 'Whiteboard photo', from: 'Student lounge', text: 'RULES\n1. Knock: three, then two.\n2. Nobody sleeps near the door.\n3. If someone says they are "just thirsty", watch them.\n4. Whoever finishes the biscuits goes to the gate.' },
  n09: { title: 'NCC store slip', from: 'Parade ground', text: 'Issued to Cdt Zoya: 1 x crate training grenades (they are NOT training grenades, do not tell the Major).\nKeep dry. Keep away from first years.' },
  n10: { title: 'Final year project report', from: 'Innovation Lab', text: 'Title: Wireless Power Transfer Over 20 m.\nReview 2 remarks: "Impressive. Please stop pointing it at people."\nPrototype moved to Lost & Found after the incident.' },
  n11: { title: 'Voice note transcript', from: 'A phone in the Quad', text: 'Amma, I am okay. College is a little... there is some problem. I am with friends. I did not drink it. I will call when I get signal. I have eaten. I have eaten, amma.' },
  n12: { title: 'Riot unit log', from: 'Ring Road', text: 'Unit 4 at campus gate. Crowd not responding to instructions.\nThey don\'t feel the front. Helmets come off if you hit them hard enough, same as ours. Go for the head after that.' },
  n13: { title: 'Bus duty roster', from: 'Bus bay', text: 'Route 11, Basavaraj. Remark: refuses to leave without full attendance.\nIn red: "Every bus, every day, every student. That is the job."' },
  n14: { title: 'Siren maintenance card', from: 'Campus works', text: 'Tested monthly. Dogs, birds and first-years all run TOWARDS it, please study this.\nWill keep ringing about twenty seconds, then needs two minutes to charge.' },
};
