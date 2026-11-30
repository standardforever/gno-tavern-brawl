// Package brawlrules holds the fight rules of Tavern Brawl: the five moves,
// what beats what, and how much damage and power each exchange gives.
//
// It is a pure package with no state, so any realm can import it and anyone
// can replay a fight from its list of moves and get the same result.
package brawlrules

// Move is one choice a fighter makes in a round.
type Move int

const (
	Fumble  Move = iota // a Special played without full power: does nothing
	Punch               // fast: beats Grab
	Kick                // strong: beats Punch
	Grab                // beats Block and Kick
	Block               // stops Punch and Kick, gains power
	Special             // needs full power: beats everything, chips through Block
)

const (
	MaxPower int64 = 100

	PunchDamage    int64 = 12
	KickDamage     int64 = 20
	GrabDamage     int64 = 16
	SpecialDamage  int64 = 32
	SpecialBlocked int64 = 14 // Special against Block

	ClashPunch   int64 = 8  // both Punch
	ClashKick    int64 = 14 // both Kick
	ClashSpecial int64 = 25 // both Special

	BlockPower int64 = 30 // a successful Block
	HitPower   int64 = 15 // landing a hit
	HurtPower  int64 = 10 // taking a hit
	ClashPower int64 = 10 // both doing the same thing
	IceSlip    int64 = 6  // Frost Lodge: a blocked attacker slips
)

// Rules are the house rules of a stage.
type Rules struct {
	PowerMult int64 // power gains are multiplied by this (Mushroom Inn: 2)
	Ice       bool  // Frost Lodge: blocked attacks slip and take IceSlip
}

// Outcome is what one exchange does to both fighters.
// Winner is 0 or 1 for the side that won the exchange, -1 for a trade or nothing.
type Outcome struct {
	Damage [2]int64
	Power  [2]int64
	Winner int
	Text   string
}

var names = []string{"fumble", "punch", "kick", "grab", "block", "special"}

func (m Move) String() string {
	if m < Fumble || m > Special {
		return "unknown"
	}
	return names[m]
}

// ParseMove reads a move name. Fumble is not a move a player can choose.
func ParseMove(s string) (Move, bool) {
	for i := 1; i < len(names); i++ {
		if names[i] == s {
			return Move(i), true
		}
	}
	return Fumble, false
}

func isAttack(m Move) bool {
	return m == Punch || m == Kick || m == Grab || m == Special
}

func damageOf(m Move) int64 {
	switch m {
	case Punch:
		return PunchDamage
	case Kick:
		return KickDamage
	case Grab:
		return GrabDamage
	case Special:
		return SpecialDamage
	}
	return 0
}

// Beats reports whether a beats b, ignoring Special and Fumble.
func Beats(a, b Move) bool {
	switch a {
	case Punch:
		return b == Grab
	case Kick:
		return b == Punch
	case Grab:
		return b == Block || b == Kick
	case Block:
		return b == Punch || b == Kick
	}
	return false
}

// Resolve works out one exchange between side 0 playing a and side 1 playing b.
func Resolve(a, b Move, r Rules) Outcome {
	mult := r.PowerMult
	if mult < 1 {
		mult = 1
	}
	o := Outcome{Winner: -1}

	// Same move on both sides.
	if a == b {
		switch a {
		case Punch:
			o.Damage = [2]int64{ClashPunch, ClashPunch}
			o.Power = [2]int64{ClashPower, ClashPower}
			o.Text = "fists collide"
		case Kick:
			o.Damage = [2]int64{ClashKick, ClashKick}
			o.Power = [2]int64{ClashPower, ClashPower}
			o.Text = "double kick"
		case Special:
			o.Damage = [2]int64{ClashSpecial, ClashSpecial}
			o.Text = "specials clash"
		case Block:
			o.Power = [2]int64{ClashPower, ClashPower}
			o.Text = "both block"
		case Grab:
			o.Text = "both grab and tumble"
		default:
			o.Text = "both fumble"
		}
		o.Power[0] *= mult
		o.Power[1] *= mult
		return o
	}

	w := -1
	switch {
	case a == Fumble:
		w = 1
	case b == Fumble:
		w = 0
	case a == Special:
		w = 0
	case b == Special:
		w = 1
	case Beats(a, b):
		w = 0
	case Beats(b, a):
		w = 1
	}
	l := 1 - w
	moves := [2]Move{a, b}
	wm, lm := moves[w], moves[l]
	o.Winner = w

	switch {
	case lm == Fumble:
		// The fumbler does nothing; the other side's move lands in full.
		if isAttack(wm) {
			o.Damage[l] = damageOf(wm)
			o.Power[w] = HitPower
			o.Power[l] = HurtPower
			o.Text = wm.String() + " lands on a fumble"
		} else {
			o.Power[w] = ClashPower
			o.Text = "block against a fumble"
		}
	case wm == Special:
		if lm == Block {
			o.Damage[l] = SpecialBlocked
			o.Text = "special smashes through the block"
		} else {
			o.Damage[l] = SpecialDamage
			o.Text = "special lands"
		}
		o.Power[l] = HurtPower
	case wm == Block:
		o.Power[w] = BlockPower
		if r.Ice {
			o.Damage[l] = IceSlip
			o.Text = "block stops the " + lm.String() + ", attacker slips on the ice"
		} else {
			o.Text = "block stops the " + lm.String()
		}
	default:
		o.Damage[l] = damageOf(wm)
		o.Power[w] = HitPower
		o.Power[l] = HurtPower
		o.Text = wm.String() + " beats " + lm.String()
	}
	o.Power[0] *= mult
	o.Power[1] *= mult
	return o
}
