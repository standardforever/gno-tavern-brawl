package brawlrules

import (
	"testing"

	"gno.land/p/nt/uassert/v0"
)

var basic = Rules{PowerMult: 1}

func TestBeatsCycle(t *testing.T) {
	uassert.True(t, Beats(Punch, Grab))
	uassert.True(t, Beats(Kick, Punch))
	uassert.True(t, Beats(Grab, Block))
	uassert.True(t, Beats(Grab, Kick))
	uassert.True(t, Beats(Block, Punch))
	uassert.True(t, Beats(Block, Kick))
	uassert.False(t, Beats(Punch, Kick))
	uassert.False(t, Beats(Block, Grab))
}

func TestKickBeatsPunch(t *testing.T) {
	o := Resolve(Kick, Punch, basic)
	uassert.Equal(t, 0, o.Winner)
	uassert.Equal(t, int64(0), o.Damage[0])
	uassert.Equal(t, KickDamage, o.Damage[1])
	uassert.Equal(t, HitPower, o.Power[0])
	uassert.Equal(t, HurtPower, o.Power[1])
}

func TestSidesAreSymmetric(t *testing.T) {
	moves := []Move{Fumble, Punch, Kick, Grab, Block, Special}
	for _, a := range moves {
		for _, b := range moves {
			x := Resolve(a, b, basic)
			y := Resolve(b, a, basic)
			uassert.Equal(t, x.Damage[0], y.Damage[1])
			uassert.Equal(t, x.Damage[1], y.Damage[0])
			uassert.Equal(t, x.Power[0], y.Power[1])
			uassert.Equal(t, x.Power[1], y.Power[0])
		}
	}
}

func TestBlockGivesPower(t *testing.T) {
	o := Resolve(Block, Kick, basic)
	uassert.Equal(t, 0, o.Winner)
	uassert.Equal(t, BlockPower, o.Power[0])
	uassert.Equal(t, int64(0), o.Damage[1])
}

func TestIceSlip(t *testing.T) {
	o := Resolve(Punch, Block, Rules{PowerMult: 1, Ice: true})
	uassert.Equal(t, 1, o.Winner)
	uassert.Equal(t, IceSlip, o.Damage[0])
}

func TestSpecialThroughBlock(t *testing.T) {
	o := Resolve(Block, Special, basic)
	uassert.Equal(t, 1, o.Winner)
	uassert.Equal(t, SpecialBlocked, o.Damage[0])
}

func TestDoublePower(t *testing.T) {
	o := Resolve(Block, Punch, Rules{PowerMult: 2})
	uassert.Equal(t, BlockPower*2, o.Power[0])
}

func TestFumble(t *testing.T) {
	o := Resolve(Fumble, Grab, basic)
	uassert.Equal(t, 1, o.Winner)
	uassert.Equal(t, GrabDamage, o.Damage[0])
}

func TestParseMove(t *testing.T) {
	m, ok := ParseMove("kick")
	uassert.True(t, ok)
	uassert.Equal(t, Kick, m)
	_, ok = ParseMove("fumble")
	uassert.False(t, ok)
	_, ok = ParseMove("headbutt")
	uassert.False(t, ok)
}
