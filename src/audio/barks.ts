/**
 * Short calls: what the squad says in a fight, what rescued people say at their counters, and the roll-call answers of
 * the infected. Plain data (tools/audio reads it to record the lines) plus the rules that keep them from getting tiresome:
 * a line that was heard a moment ago is not said again, silence is better.
 */
export type Mood = 'calm' | 'urgent' | 'shouted' | 'whispered' | 'tired';
export type BarkWho = 'rahul' | 'ananya' | 'manjunath' | 'shanthamma' | 'leela' | 'kiran' | 'zoya' | 'infected' | 'player_m' | 'player_f';
export interface Bark { who: BarkWho; text: string; mood: Mood }

export const BARKS: Record<string, Bark> = {
  b_rahul_reloading_0: { who: 'rahul', text: "Empty! Slower than hostel Wi-Fi, this thing.", mood: 'urgent' },
  b_rahul_reloading_1: { who: 'rahul', text: 'Somebody stand in front of me. Anybody.', mood: 'urgent' },
  b_ananya_reloading_0: { who: 'ananya', text: 'Changing mags. Talk among yourselves.', mood: 'calm' },
  b_ananya_reloading_1: { who: 'ananya', text: "I'm out. Watch my left.", mood: 'urgent' },
  b_manjunath_reloading_0: { who: 'manjunath', text: 'One minute, please. Loading.', mood: 'calm' },
  b_manjunath_reloading_1: { who: 'manjunath', text: 'Stand beside me. I am loading.', mood: 'urgent' },

  b_rahul_kill_0: { who: 'rahul', text: 'Attendance shortage. Detained.', mood: 'calm' },
  b_rahul_kill_1: { who: 'rahul', text: "He'll need a medical certificate for that.", mood: 'calm' },
  b_ananya_kill_0: { who: 'ananya', text: 'Down. Next.', mood: 'calm' },
  b_ananya_kill_1: { who: 'ananya', text: 'That one was in my lab batch.', mood: 'tired' },
  b_manjunath_kill_0: { who: 'manjunath', text: 'No entry.', mood: 'calm' },
  b_manjunath_kill_1: { who: 'manjunath', text: 'I asked for his card. I asked nicely.', mood: 'calm' },

  b_rahul_hurt_0: { who: 'rahul', text: "Ow! That's my bowling arm!", mood: 'shouted' },
  b_ananya_hurt_0: { who: 'ananya', text: "I'm hurt. I'm fine. I'm hurt.", mood: 'urgent' },
  b_manjunath_hurt_0: { who: 'manjunath', text: 'It is nothing. ... It is something.', mood: 'tired' },

  b_rahul_downed_0: { who: 'rahul', text: "I'm down! I'm down, come fast!", mood: 'shouted' },
  b_rahul_downed_1: { who: 'rahul', text: 'Tell amma I was studying!', mood: 'shouted' },
  b_ananya_downed_0: { who: 'ananya', text: "I can't get up. Don't make a speech, just come.", mood: 'urgent' },
  b_ananya_downed_1: { who: 'ananya', text: "I'm down! Somebody, quickly!", mood: 'urgent' },
  b_manjunath_downed_0: { who: 'manjunath', text: 'I am down. Finish them first, then come.', mood: 'urgent' },
  b_manjunath_downed_1: { who: 'manjunath', text: 'My leg. Somebody, please.', mood: 'tired' },

  b_rahul_revive_0: { who: 'rahul', text: "Up, up. I'm not doing the group project alone.", mood: 'urgent' },
  b_rahul_revive_1: { who: 'rahul', text: "Don't die now. The bus is free.", mood: 'urgent' },
  b_ananya_revive_0: { who: 'ananya', text: 'Look at me. Say something new.', mood: 'urgent' },
  b_ananya_revive_1: { who: 'ananya', text: 'Slowly. Left foot first.', mood: 'calm' },
  b_manjunath_revive_0: { who: 'manjunath', text: 'Give me your hand. Nobody sleeps on duty.', mood: 'calm' },
  b_manjunath_revive_1: { who: 'manjunath', text: 'Up. Your shift is not over.', mood: 'calm' },

  b_rahul_thanks_0: { who: 'rahul', text: "I'll sign your attendance till graduation.", mood: 'tired' },
  b_rahul_thanks_1: { who: 'rahul', text: 'One masala dosa. My treat.', mood: 'tired' },
  b_ananya_thanks_0: { who: 'ananya', text: 'Thank you. We will never discuss this.', mood: 'tired' },
  b_ananya_thanks_1: { who: 'ananya', text: 'I owe you one. Only one.', mood: 'tired' },
  b_manjunath_thanks_0: { who: 'manjunath', text: 'Thank you. I will remember your number.', mood: 'calm' },
  b_manjunath_thanks_1: { who: 'manjunath', text: 'God bless. ... Now let go of my hand.', mood: 'tired' },

  b_rahul_spotted_0: { who: 'rahul', text: "Guys. Guys. They've seen us.", mood: 'whispered' },
  b_rahul_spotted_1: { who: 'rahul', text: "That's the whole of third sem.", mood: 'urgent' },
  b_ananya_spotted_0: { who: 'ananya', text: 'More of them. Same lanyards.', mood: 'calm' },
  b_ananya_spotted_1: { who: 'ananya', text: "That's not a queue. Move.", mood: 'urgent' },
  b_manjunath_spotted_0: { who: 'manjunath', text: 'Visitors. Without passes.', mood: 'calm' },

  b_rahul_hold_0: { who: 'rahul', text: 'Okay, sitting here. Like a bag.', mood: 'calm' },
  b_rahul_hold_1: { who: 'rahul', text: 'Fine. Not moving.', mood: 'calm' },
  b_ananya_hold_0: { who: 'ananya', text: 'Staying. Come back for us.', mood: 'calm' },
  b_ananya_hold_1: { who: 'ananya', text: "I'll stay here. Don't take long.", mood: 'calm' },
  b_manjunath_hold_0: { who: 'manjunath', text: 'I will stand here. I am good at standing.', mood: 'calm' },
  b_manjunath_hold_1: { who: 'manjunath', text: 'This is my post now.', mood: 'calm' },
  b_rahul_follow_0: { who: 'rahul', text: 'Coming, coming.', mood: 'calm' },
  b_rahul_follow_1: { who: 'rahul', text: 'Wait for me, wait for me!', mood: 'urgent' },
  b_ananya_follow_0: { who: 'ananya', text: 'Right behind you.', mood: 'calm' },
  b_ananya_follow_1: { who: 'ananya', text: 'Go. I have your back.', mood: 'calm' },
  b_manjunath_follow_0: { who: 'manjunath', text: 'Walk. I am with you.', mood: 'calm' },
  b_manjunath_follow_1: { who: 'manjunath', text: 'Coming. Slowly, but coming.', mood: 'calm' },

  b_rahul_wavestart_0: { who: 'rahul', text: "That's the next batch.", mood: 'urgent' },
  b_ananya_wavestart_0: { who: 'ananya', text: "Here comes the nine o'clock crowd.", mood: 'urgent' },
  b_manjunath_wavestart_0: { who: 'manjunath', text: 'Gate duty again. Come.', mood: 'calm' },
  b_rahul_waveclear_0: { who: 'rahul', text: 'Smriti Plus, never for... No. Stop it.', mood: 'tired' },
  b_ananya_waveclear_0: { who: 'ananya', text: "It's quiet. I don't trust it.", mood: 'calm' },
  b_manjunath_waveclear_0: { who: 'manjunath', text: 'Drink some water. Tap water only.', mood: 'calm' },

  b_shanthamma_perk_0: { who: 'shanthamma', text: "Eat it while it's hot.", mood: 'calm' },
  b_leela_heal_0: { who: 'leela', text: 'Hold still. It stings because it works.', mood: 'calm' },
  b_kiran_upgrade_0: { who: 'kiran', text: "Don't tell the lab in-charge.", mood: 'whispered' },
  b_zoya_grenade_0: { who: 'zoya', text: "Count to three. Then don't be there.", mood: 'calm' },

  // the roll call: single dazed students, each a different voice; the game builds the ragged chorus from them
  b_infected_present_0: { who: 'infected', text: 'Present, sir.', mood: 'tired' },
  b_infected_present_1: { who: 'infected', text: 'Present, sir.', mood: 'whispered' },
  b_infected_present_2: { who: 'infected', text: 'Yes, sir. Present.', mood: 'tired' },
  b_infected_present_3: { who: 'infected', text: 'Here, sir. ... Here, sir.', mood: 'tired' },
  b_infected_present_4: { who: 'infected', text: "Present, ma'am.", mood: 'whispered' },
  b_infected_present_5: { who: 'infected', text: 'Forty-two. Present.', mood: 'tired' },
  b_infected_present_6: { who: 'infected', text: 'Proxy, sir. ... Present, sir.', mood: 'whispered' },
  b_infected_present_7: { who: 'infected', text: 'Present, sir.', mood: 'calm' },
  // the player's shout that starts it
  b_player_m_attendance_0: { who: 'player_m', text: 'Attendance!', mood: 'shouted' },
  b_player_m_attendance_1: { who: 'player_m', text: 'Attendance!', mood: 'shouted' },
  b_player_m_attendance_2: { who: 'player_m', text: 'Attendance, please!', mood: 'shouted' },
  b_player_f_attendance_0: { who: 'player_f', text: 'Attendance!', mood: 'shouted' },
  b_player_f_attendance_1: { who: 'player_f', text: 'Attendance!', mood: 'shouted' },
  b_player_f_attendance_2: { who: 'player_f', text: 'Attendance, please!', mood: 'shouted' },
};

/** seconds before the whole squad may use this kind of call again, and whether a stale line may be repeated */
const RULES: Record<string, { gap: number; again: boolean; urgent?: boolean }> = {
  reloading: { gap: 40, again: false }, kill: { gap: 35, again: false }, hurt: { gap: 20, again: false }, spotted: { gap: 30, again: false },
  downed: { gap: 0, again: true, urgent: true }, revive: { gap: 3, again: true, urgent: true }, thanks: { gap: 3, again: true },
  hold: { gap: 2, again: true, urgent: true }, follow: { gap: 2, again: true, urgent: true },
  waveStart: { gap: 5, again: false }, waveClear: { gap: 5, again: false },
  attendance: { gap: 0.5, again: true, urgent: true }, // the player's own shout
  perk: { gap: 30, again: false }, heal: { gap: 60, again: false }, upgrade: { gap: 60, again: false }, grenade: { gap: 60, again: false },
};
/** a line is not said twice within this many seconds, unless its kind must always be answered */
const STALE = 300;

export class BarkPicker {
  private last = new Map<string, number>();
  private said = new Map<string, number>();
  private lastAny = -99;
  constructor(private has: (id: string) => boolean) {}

  /** The id to play now, or null: nobody recorded it, it was heard too recently, or somebody else is speaking. */
  pick(who: string, category: string, now: number, storyRunning: boolean): string | null {
    const r = RULES[category];
    if (!r) return null;
    if (!r.urgent && (storyRunning || now - this.lastAny < 4)) return null;
    if (now - (this.last.get(category) ?? -999) < r.gap) return null;
    const pre = `b_${who}_${category.toLowerCase()}_`;
    let ids = Object.keys(BARKS).filter((k) => k.startsWith(pre) && this.has(k));
    const fresh = ids.filter((k) => now - (this.said.get(k) ?? -9999) > STALE);
    if (fresh.length) ids = fresh; else if (!r.again) return null;
    if (!ids.length) return null;
    // the one heard longest ago, with chance deciding between lines never heard
    ids.sort((a, b) => (this.said.get(a) ?? -Math.random() * 9 - 9) - (this.said.get(b) ?? -Math.random() * 9 - 9));
    const id = ids[0];
    this.last.set(category, now); this.said.set(id, now); this.lastAny = now;
    return id;
  }
}
