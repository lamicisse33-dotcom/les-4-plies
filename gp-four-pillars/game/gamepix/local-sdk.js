// Local test stand-in. Not for GamePix submission; does not request ads.
window.GamePix={
  lifecycle:{loading(){},loaded(){return Promise.resolve()},gameStart(){}},
  events:{on(){}},
  ads:{interstitial(){return Promise.resolve({success:false})}},
  multiplayer:{inviteParams:null,addJoinRoomListener(){},updateRoom(){},leftRoom(){},showInvite(){return Promise.resolve({code:404})}}
};
