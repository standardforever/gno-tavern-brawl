// One interface for the screens, whether the game runs on a real chain with
// Adena, or in demo mode in the browser.
import * as chain from './chain.js';
import * as wallet from './wallet.js';
import { DemoRealm, DEMO_PLAYER } from './demo.js';

export function makeBackend(net) {
  if (net.id === 'demo') {
    const realm = new DemoRealm();
    return {
      net,
      demo: true,
      realm,
      connect: async () => DEMO_PLAYER,
      call: (me, func, args, send) => realm.call(me, func, args, send),
      getFight: async (id) => realm.getFight(id),
      getProfile: async (a) => realm.getProfile(a),
      getPlayerFights: async (a) => realm.getPlayerFights(a),
      getOpenDuels: async () => realm.getOpenDuels(),
      height: async () => realm.height(),
      balance: async (a) => realm.balance(a),
      isLive: async () => true,
      nameOf: (a) => realm.nameOf(a),
    };
  }
  return {
    net,
    demo: false,
    connect: () => wallet.connect(net),
    call: (me, func, args, send) => wallet.call(net, me, func, args, send),
    getFight: (id) => chain.getFight(net, id),
    getProfile: (a) => chain.getProfile(net, a),
    getPlayerFights: (a) => chain.getPlayerFights(net, a),
    getOpenDuels: () => chain.getOpenDuels(net),
    height: () => chain.getHeight(net),
    balance: (a) => chain.getBalance(net, a),
    isLive: () => chain.isLive(net),
    nameOf: null,
  };
}
