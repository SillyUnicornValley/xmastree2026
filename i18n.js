/* Interface language: English or Chinese (docs/design.md, decision 19).
 *
 * Only the page's own words change. What a visitor wrote (cards, captions,
 * names) stays exactly as written, and a saved copy of the tree is the same
 * file in either language.
 *
 * The first visit follows the browser's language; the button in the
 * bottom-right corner switches, and the choice is remembered on this device.
 *
 * Markup: data-i18n="key" sets an element's text, data-i18n-html="key" its
 * HTML (our own strings only, never a visitor's), and
 * data-i18n-attr="aria-label:key placeholder:key2" its attributes.
 * Script: I18N.t("key", { n: 3 }). A value is a string ({name} is filled in),
 * a function of those values (for plurals), or an array.
 */
(() => {
  "use strict";
  const LS = "tree2026.lang";

  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  const STR = {
    en: {
      title: "My 2026 Tree",
      subtitle: "Hang a memory, a hope, a thank-you, or a photo.",
      countLabel: ({ n }) => (n === 1 ? "ornament" : "ornaments"),
      countTitle: ({ cards, photos }) => `${cards} cards · ${photos} photos`,
      emptyTree: "The tree is waiting for its first ornament.",
      hangOrnament: "Hang an ornament",
      more: "More",
      seeAll: "See all",
      replay: "Replay", finale: "Finale",
      replaySub: "Open your ornaments one by one",
      finaleSub: "A short film of your year, 2026 → 2027",
      musicTapOff: "Tap to turn it off", musicTapOn: "Tap to turn it on",
      playMusic: "Play and music",

      // the hang form
      ornamentType: "Ornament type",
      tabCard: "A card", tabCardSub: "Your year, your hopes, your thanks",
      tabPhoto: "A photo", tabPhotoSub: "A moment and the story behind it",
      cardIs: "This card is",
      typeMemory: "A memory", typeHope: "A wish", typeThanks: "A thank-you",
      thanksTo: "Thank you to <em>(optional)</em>",
      thanksToPh: "A name, or a few",
      memoryLabel: "The moment I'll keep from 2026",
      memoryPh: "A trip, a first time, a day with someone you love…",
      hopeLabel: "What I'm hoping for in 2027",
      hopePh: "For me, for the people around me…",
      thanksLabel: "Because…",
      thanksPh: "What they did, and what it meant",
      signed: "Signed <em>(optional)</em>",
      yourName: "Your name",
      when: "When <em>(optional)</em>",
      photoReq: "Photo <em class=\"req\">(required)</em>",
      choosePhoto: "Choose a photo",
      dropHere: "Drop a photo here",
      orClick: "or click to choose one",
      captionLabel: "A line for the bottom of the polaroid <em>(optional)</em>",
      captionPh: "Where was this? What were we laughing about?",
      keepShort: "Keep it short.",
      cancel: "Cancel",
      close: "Close",
      hangIt: "Hang it on the tree",
      editTitle: "Edit your ornament",
      saveChanges: "Save changes",
      saving: "Saving…",
      hanging: "Hanging…",
      writeFirst: "Write a few words first.",
      choosePhotoFirst: "Choose a photo first.",
      badPhoto: "That file couldn't be opened as a photo. Please try a JPG or PNG.",
      saveChangesFailed: "Couldn't save the changes. Please try again.",
      saveFailed: "Something went wrong while saving. Please try again.",
      draftPhoto: "Your words are back from last time. The photo needs choosing again.",
      draftCard: "Your words are back from last time. Nothing went up to the tree.",
      updated: "Your ornament has been updated.",
      cardHung: "Your card is on the tree. Thank you!",
      photoHung: "Your photo is on the tree. Thank you!",
      treeFull: ({ max }) => `Your tree is full: ${max} ornaments. Take one down to hang a new one.`,

      // the list
      allTitle: "Everything on the tree",
      show: "Show", all: "All", cards: "Cards", photos: "Photos",
      allHint: "Tap any of them to read it. Tap ☆ to put it in the finale, up to 12; pick none and the finale picks for you.",
      featureOff: "☆ Put in the finale", featureOn: "★ In the finale", featureLabel: "In the finale",
      featureCount: ({ n, max }) => `★ ${n} / ${max} in the finale`,
      featureNone: "☆ None picked yet: the finale picks for you",
      featureFull: ({ max }) => `The finale takes up to ${max}. Take one out first.`,
      allMeta: ({ cards, photos }) => `${plural(cards, "card", "cards")} · ${plural(photos, "photo", "photos")}`,
      noCards: "No cards yet.", noPhotos: "No photos yet.", nothingYet: "Nothing on your tree yet.",
      example: "example",
      aPhoto: "A photo", aCard: "A card",

      // the viewers
      photo: "Photo", card: "Card",
      exampleTag: "Example", exampleCard: "Example card",
      welcome: "Welcome",
      thankYou: "Thank you",
      thankYouTo: ({ name }) => `Thank you, ${name}`,
      hangFirst: "Hang your first one",
      restoreSaved: "Restore a saved copy",
      edit: "Edit",
      takeDown: "Take it down",
      takeDownAgain: "Tap again to take it down",
      takingDown: "Taking it down…",
      takeDownFailed: "Couldn't take it down. Please try again.",
      takenDown: "Your ornament is off the tree.",

      // ornaments on the tree
      hookLabel: "An empty hook: hang something here",
      hookTip: "Hang one here",
      welcomeLabel: "Welcome to your tree",
      welcomeTip: "Open me first",
      photoLabel: "Photo",
      exampleLabel: ({ label }) => `Example — ${label}`,
      exampleTip: ({ tip }) => `Example · ${tip}`,
      exampleBadge: "eg",
      welcomeName: "Your tree",
      welcomeText: "This is your 2026 tree. Hang the moments you want to keep, what you're hoping for, " +
        "and the people you're grateful to, as cards or photos. Tap an empty hook to hang the first one.\n\n" +
        "Everything stays in this browser, on this device.",

      // keep your tree
      keepTitle: "Keep your tree",
      keepIntro: "Your tree lives only in this browser. Clearing the browser's data, or opening the link somewhere else, won't bring it back. A saved copy will.",
      saveCopy: "Save a copy",
      saveCopyText: "The whole tree, photos and all, in one file. Keep it somewhere safe, or send it to your other phone or computer.",
      restoreCopy: "Restore from a copy",
      restoreText: "Pick a file you saved before. It replaces the tree in this browser.",
      wechatTip: "Got the file in WeChat? Open it there, tap ⋯ › Open in another app › Save to Files, then pick it here.",
      replaceTree: "Replace my tree",
      keepBtn: "Keep your tree: save or restore a copy",
      keepEmptyHad: "Your tree is empty here. Have a copy? Restore it below.",
      keepEmpty: "Your tree is empty. Moving from another phone or computer? Restore your copy below.",
      keepNotSaved: ({ n }) => `Not saved yet. ${n} ${n === 1 ? "ornament is" : "ornaments are"} only in this browser.`,
      keepChanged: ({ day, n }) => `Last saved ${day}. ${plural(n, "change", "changes")} since then.`,
      keepSaved: ({ day }) => `Saved ${day}. Nothing new since.`,
      saveInApp: "Saving doesn't work inside this app. Tap ⋯ at the top right, open the page in your browser, and save from there.",
      saveEmpty: "Your tree is empty, so there's nothing to save yet.",
      savedAs: ({ n, name }) => `Saved ${plural(n, "ornament", "ornaments")} as ${name}. To move it to another phone or computer, send yourself the file (AirDrop, WeChat, email), open this page there and tap “Restore from a copy”.`,
      saveCopyFailed: "Couldn't save a copy. Please try again.",
      replaceConfirm: ({ now, n }) => `This replaces the ${plural(now, "ornament", "ornaments")} on your tree now with the ${n} in this copy. The ones there now will be gone.`,
      unchanged: ({ msg }) => `${msg} Your tree hasn't changed.`,
      cantRead: "Couldn't read this file. Your tree hasn't changed.",
      cantRestore: "Couldn't restore it.",
      restored: ({ n }) => `Restored ${plural(n, "ornament", "ornaments")}.`,

      // storage errors
      errNoDb: "This browser can't keep a tree. Please open the link in Safari or Chrome.",
      errBlocked: "The tree is open in another tab. Please close it and reload.",
      errSave: "Couldn't save to this browser. Please try again.",
      errFull: "This browser has no room left for more photos. Take one down, or save a copy of your tree (the button at the bottom left) and free some space.",
      errGone: "That ornament isn't on the tree any more.",
      fileDamaged: "This file is damaged, so it can't be restored.",
      fileNotTree: "This isn't a saved copy of a memory tree.",
      fileNewer: "This copy was saved by a newer version. Reload the page and try again.",
      fileUnknown: "This copy is in a format this page doesn't know.",
      fileTooMany: ({ max }) => `This copy has more than ${max} ornaments, more than a tree can hold.`,
      noRoom: "This browser doesn't have room for this tree.",
      restoreFailed: "Couldn't restore it in this browser.",

      // make it yours
      changeLook: "Change the look",
      decoTitle: "Make it yours",
      settings: "Settings",
      tabLook: "Look", tabSound: "Sound", tabScene: "Scene",
      tree: "Tree",
      storybook: "Storybook", lights: "Lights", paper: "Paper cut", lowpoly: "Low-poly",
      photoOrn: "Photo ornaments",
      bauble: "Bauble", polaroid: "Polaroid", frame: "Gold frame", tag: "Gift tag",
      song: "Song",
      medley: "All four, one after another",
      jingle: "Jingle Bells", wish: "We Wish You a Merry Christmas", deck: "Deck the Halls", silent: "Silent Night",
      instrument: "Instrument",
      musicbox: "Music box", piano: "Soft piano", bells: "Bells & sleigh",
      intro: "Intro", playAgain: "Play again",
      shuffle: "Shuffle", meteor: "Shooting star", spiral: "Garland spark", gather: "Snow gathers", fireflies: "Fireflies",
      santa: "Santa", summonSanta: "Summon Santa",
      guide: "Guide", showAround: "Replay the tour",
      savedHere: "Saved on this device only.",
      musicOn: "Music on", musicOff: "Music off",

      // the gate
      gateKicker: "Christmas 2026",
      lightTree: "Light the tree",
      soundOn: "There's music, so turn your sound on.",

      // the tour
      skip: "Skip", next: "Next", done: "Done",
      step: ({ i, n }) => `Step ${i} of ${n}`,
      tour1Title: "Welcome to your tree!",
      tour1Body: "Hang this year's moments, wishes and thank-yous on it, as cards or photos. It's kept in this browser, on this device.",
      tour2Title: "Open an ornament",
      tour2BodyFresh: "Tap any ornament to open it. The gold envelope is a note from your tree.",
      tour2Body: "Tap any ornament to open it, change it or take it down.",
      tour3Title: "Look back",
      tour3BodyPhone: "Tap the music button to replay your ornaments one by one, watch the finale made from them, or turn the music on or off. To see them all as a list, tap the count at the top.",
      tour3Body: "Press Play to replay your ornaments one by one, or to watch the finale made from them. To see them all as a list, tap the count at the top.",
      tour4Title: "Make it yours",
      tour4Body: "Change the tree, the photo frames, the music and the language here. This tour is in there too.",
      tour5Title: "Hang your first one",
      tour5Body: "Tap an empty hook on the tree, or the button below, and write a card or add a photo.",
      tour5Done: "Hang one",
      tourEndTitle: "That's it!",
      tourEndBody: ({ max }) => `Hang as many as you like, up to ${max}.`,

      // replay and the finale
      exitReplay: "Exit replay",
      nothingToShow: "Nothing to show yet.",
      paused: "Paused. Press space to go on.",
      playing: "Playing.",
      nothingOnTree: "Nothing on the tree yet.",
      pause: "Pause", play: "Play", restart: "Restart", fullScreen: "Full screen",
      soundOnBtn: "Sound on", soundOffBtn: "Sound off",
      position: "Position",
      preparingMusic: "Preparing music…",
      chKeep: "What I'll keep from 2026", chThanks: "Who I'm grateful for", chHope: "What I hope for in 2027",
      treeWords: "This year, worth keeping.",
      filmThanksTo: ({ names }) => `Thank you to ${names}`,
      filmThanksMe: "And thank you, me, for keeping going",
      nudgeHope: "No wish for 2027 yet. Hang one?", nudgeThanks: "No thank-you yet. Hang one?",
      filmWishes: "Every wish, carried forward",
      heresTo: "Here's to 2027",
      greetings: ["Merry Christmas!", "Happy Holidays!", "Ho ho ho!", "Joy to you!", "Season's Greetings!", "Warm wishes!"],
      hoHoHo: "Ho ho ho!",

      inApp: "You're inside an app. Tap <strong>⋯</strong> at the top right and open this page in your browser, so your tree is kept there.",
      dismiss: "Dismiss",
      samplePhoto: "Sample photo",
      yourPhoto: "Your photo",
    },

    zh: {
      title: "我的 2026 圣诞树",
      subtitle: "挂上一段回忆、一个心愿、一句感谢或一张照片。",
      countLabel: () => "件挂饰",
      countTitle: ({ cards, photos }) => `${cards} 张卡片 · ${photos} 张照片`,
      emptyTree: "这棵树还在等它的第一件挂饰。",
      hangOrnament: "挂一件挂饰",
      more: "更多",
      seeAll: "查看全部",
      replay: "回放", finale: "终章",
      replaySub: "把挂饰一件件打开来看",
      finaleSub: "用你的挂饰做成的短片，2026 → 2027",
      musicTapOff: "点一下关掉", musicTapOn: "点一下打开",
      playMusic: "播放和音乐",

      ornamentType: "挂饰类型",
      tabCard: "一张卡片", tabCardSub: "这一年的回忆、心愿和感谢",
      tabPhoto: "一张照片", tabPhotoSub: "一个瞬间，和它背后的故事",
      cardIs: "这张卡片写的是",
      typeMemory: "回忆", typeHope: "心愿", typeThanks: "感谢",
      thanksTo: "想感谢的人 <em>（选填）</em>",
      thanksToPh: "一个名字，或者几个",
      memoryLabel: "2026 年想留住的那一刻",
      memoryPh: "一次旅行、一个第一次、和喜欢的人一起度过的一天……",
      hopeLabel: "2027 年的心愿",
      hopePh: "给自己的，也给身边的人……",
      thanksLabel: "因为……",
      thanksPh: "TA 做了什么，对你意味着什么",
      signed: "署名 <em>（选填）</em>",
      yourName: "你的名字",
      when: "日期 <em>（选填）</em>",
      photoReq: "照片 <em class=\"req\">（必选）</em>",
      choosePhoto: "选择照片",
      dropHere: "把照片拖到这里",
      orClick: "或点击选择一张",
      captionLabel: "写在拍立得下方的一句话 <em>（选填）</em>",
      captionPh: "这是在哪儿？那时我们在笑什么？",
      keepShort: "短短一句就好。",
      cancel: "取消",
      close: "关闭",
      hangIt: "挂到树上",
      editTitle: "修改这件挂饰",
      saveChanges: "保存修改",
      saving: "正在保存……",
      hanging: "正在挂上……",
      writeFirst: "先写几个字吧。",
      choosePhotoFirst: "请先选一张照片。",
      badPhoto: "这个文件打不开，换一张 JPG 或 PNG 试试。",
      saveChangesFailed: "修改没能保存，请再试一次。",
      saveFailed: "保存时出了点问题，请再试一次。",
      draftPhoto: "上次写的字还在，照片需要重新选一下。",
      draftCard: "上次写的字还在，还没有挂到树上。",
      updated: "挂饰已经更新。",
      cardHung: "卡片挂上树了，谢谢你！",
      photoHung: "照片挂上树了，谢谢你！",
      treeFull: ({ max }) => `树已经挂满了：${max} 件挂饰。取下一件，才能挂新的。`,

      allTitle: "树上的全部挂饰",
      show: "显示", all: "全部", cards: "卡片", photos: "照片",
      allHint: "点开任意一件就能阅读。点 ☆ 放进终章，最多 12 张；一张都不选，终章会自动挑。",
      featureOff: "☆ 放进终章", featureOn: "★ 已放进终章", featureLabel: "放进终章",
      featureCount: ({ n, max }) => `★ 放进终章：${n} / ${max}`,
      featureNone: "☆ 还没选：终章会自动挑",
      featureFull: ({ max }) => `终章最多放 ${max} 张，先取消一张。`,
      allMeta: ({ cards, photos }) => `${cards} 张卡片 · ${photos} 张照片`,
      noCards: "还没有卡片。", noPhotos: "还没有照片。", nothingYet: "树上还什么都没有。",
      example: "示例",
      aPhoto: "一张照片", aCard: "一张卡片",

      photo: "照片", card: "卡片",
      exampleTag: "示例", exampleCard: "示例卡片",
      welcome: "欢迎",
      thankYou: "谢谢你",
      thankYouTo: ({ name }) => `谢谢你，${name}`,
      hangFirst: "挂上第一件",
      restoreSaved: "从保存的副本恢复",
      edit: "修改",
      takeDown: "取下来",
      takeDownAgain: "再点一次就取下",
      takingDown: "正在取下……",
      takeDownFailed: "没能取下来，请再试一次。",
      takenDown: "这件挂饰已经取下。",

      hookLabel: "一个空挂钩：在这里挂点什么吧",
      hookTip: "挂在这里",
      welcomeLabel: "欢迎来到你的树",
      welcomeTip: "先打开我",
      photoLabel: "照片",
      exampleLabel: ({ label }) => `示例：${label}`,
      exampleTip: ({ tip }) => `示例 · ${tip}`,
      exampleBadge: "例",
      welcomeName: "你的树",
      welcomeText: "这是你的 2026 圣诞树。把想留住的瞬间、对新一年的心愿、想感谢的人，" +
        "用卡片或照片挂上来吧。点一个空挂钩，挂上第一件。\n\n" +
        "所有内容都只保存在这个浏览器、这台设备上。",

      keepTitle: "保存你的树",
      keepIntro: "你的树只存在这个浏览器里。清除浏览器数据，或者换个地方打开链接，它都不会回来；存下的副本可以。",
      saveCopy: "存一份副本",
      saveCopyText: "整棵树连同照片，存成一个文件。放在稳妥的地方，或者发到你的另一台手机、电脑上。",
      restoreCopy: "从副本恢复",
      restoreText: "选一个之前保存的文件，它会替换这个浏览器里的树。",
      wechatTip: "文件在微信里？先在微信中打开它，点 ⋯ › 用其他应用打开 › 存储到“文件”，再回到这里选择。",
      replaceTree: "替换我的树",
      keepBtn: "保存你的树：存副本或从副本恢复",
      keepEmptyHad: "这里的树是空的。有副本吗？在下面恢复。",
      keepEmpty: "你的树还是空的。从别的手机或电脑搬过来？在下面恢复你的副本。",
      keepNotSaved: ({ n }) => `还没保存过。这 ${n} 件挂饰只存在这个浏览器里。`,
      keepChanged: ({ day, n }) => `上次保存于 ${day}，之后有 ${n} 处改动。`,
      keepSaved: ({ day }) => `已于 ${day} 保存，之后没有新改动。`,
      saveInApp: "在这个 App 里没法保存。点右上角 ⋯，在浏览器中打开这个页面，再从那里保存。",
      saveEmpty: "树还是空的，暂时没有可保存的内容。",
      savedAs: ({ n, name }) => `已把 ${n} 件挂饰存为 ${name}。要搬到另一台手机或电脑，把文件发给自己（隔空投送、微信、邮件都行），在那边打开这个页面，点“从副本恢复”。`,
      saveCopyFailed: "副本没能保存，请再试一次。",
      replaceConfirm: ({ now, n }) => `这会用副本里的 ${n} 件挂饰，替换树上现有的 ${now} 件。现有的会被清掉。`,
      unchanged: ({ msg }) => `${msg}你的树没有任何变化。`,
      cantRead: "这个文件读不出来。你的树没有任何变化。",
      cantRestore: "没能恢复。",
      restored: ({ n }) => `已恢复 ${n} 件挂饰。`,

      errNoDb: "这个浏览器保存不了你的树。请用 Safari 或 Chrome 打开链接。",
      errBlocked: "这棵树已在另一个标签页中打开。请关掉那个标签页，再刷新。",
      errSave: "没能保存到这个浏览器，请再试一次。",
      errFull: "这个浏览器没有空间再放照片了。取下一件，或者存一份副本（左下角的按钮）再腾出空间。",
      errGone: "这件挂饰已经不在树上了。",
      fileDamaged: "这个文件已损坏，没法恢复。",
      fileNotTree: "这不是圣诞树保存的副本。",
      fileNewer: "这个副本是更新的版本保存的。请刷新页面再试。",
      fileUnknown: "这个副本的格式，这个页面不认识。",
      fileTooMany: ({ max }) => `这个副本超过 ${max} 件挂饰，一棵树挂不下。`,
      noRoom: "这个浏览器没有足够空间放下这棵树。",
      restoreFailed: "没能在这个浏览器里恢复。",

      changeLook: "换个样子",
      decoTitle: "打扮你的树",
      settings: "设置",
      tabLook: "外观", tabSound: "声音", tabScene: "场景",
      tree: "树",
      storybook: "绘本", lights: "灯光", paper: "剪纸", lowpoly: "低多边形",
      photoOrn: "照片挂饰",
      bauble: "彩球", polaroid: "拍立得", frame: "金色相框", tag: "礼物吊牌",
      song: "曲目",
      medley: "四首轮流播放",
      jingle: "铃儿响叮当", wish: "祝你圣诞快乐", deck: "装饰大厅", silent: "平安夜",
      instrument: "乐器",
      musicbox: "八音盒", piano: "轻柔钢琴", bells: "铃铛与雪橇",
      intro: "开场", playAgain: "再看一次",
      shuffle: "随机", meteor: "流星", spiral: "彩带火花", gather: "雪花聚拢", fireflies: "萤火虫",
      santa: "圣诞老人", summonSanta: "召唤圣诞老人",
      guide: "引导", showAround: "重看引导",
      savedHere: "只保存在这台设备上。",
      musicOn: "音乐：开", musicOff: "音乐：关",

      gateKicker: "2026 圣诞",
      lightTree: "点亮圣诞树",
      soundOn: "有音乐哦，记得打开声音。",

      skip: "跳过", next: "下一步", done: "完成",
      step: ({ i, n }) => `第 ${i} 步，共 ${n} 步`,
      tour1Title: "欢迎来到你的树！",
      tour1Body: "把这一年的瞬间、心愿和感谢，用卡片或照片挂上去。它保存在这个浏览器、这台设备上。",
      tour2Title: "打开一件挂饰",
      tour2BodyFresh: "点任意一件挂饰就能打开。金色信封是这棵树写给你的话。",
      tour2Body: "点任意一件挂饰就能打开、修改或取下。",
      tour3Title: "回头看看",
      tour3BodyPhone: "点音乐按钮，可以把挂饰一件件回放、看用它们做成的终章，也可以开关音乐。想一次看全部，点顶部的数字。",
      tour3Body: "点「播放」，可以把挂饰一件件回放，也可以看用它们做成的终章。想一次看全部，点顶部的数字。",
      tour4Title: "打扮你的树",
      tour4Body: "在这里换树的样式、照片相框、音乐和语言。这段引导也在里面。",
      tour5Title: "挂上第一件",
      tour5Body: "点树上的空挂钩，或者下面的按钮，写一张卡片或放一张照片。",
      tour5Done: "去挂一件",
      tourEndTitle: "就这些！",
      tourEndBody: ({ max }) => `想挂多少就挂多少，最多 ${max} 件。`,

      exitReplay: "退出回放",
      nothingToShow: "还没有可以播放的内容。",
      paused: "已暂停，按空格键继续。",
      playing: "播放中。",
      nothingOnTree: "树上还什么都没有。",
      pause: "暂停", play: "播放", restart: "重新开始", fullScreen: "全屏",
      soundOnBtn: "声音：开", soundOffBtn: "声音：关",
      position: "进度",
      preparingMusic: "正在准备音乐……",
      chKeep: "2026 年想留住的", chThanks: "想感谢的人", chHope: "2027 年的心愿",
      treeWords: "这一年，值得珍藏。",
      filmThanksTo: ({ names }) => `谢谢${names}`,
      filmThanksMe: "也谢谢这一年，一直往前走的自己",
      nudgeHope: "还没有给 2027 的心愿，挂一张？", nudgeThanks: "还没有感谢卡，挂一张？",
      filmWishes: "每个心愿，都带着往前走",
      heresTo: "Hello，2027",
      greetings: ["圣诞快乐！", "节日快乐！", "Ho ho ho！", "愿你开心！", "佳节愉快！", "温暖的祝福！"],
      hoHoHo: "Ho ho ho！",

      inApp: "你正在 App 内打开。点右上角 <strong>⋯</strong>，选择在浏览器中打开，你的树才能保存在浏览器里。",
      dismiss: "关闭",
      samplePhoto: "示例照片",
      yourPhoto: "你的照片",
    },
  };

  function pick() {
    try {
      const saved = JSON.parse(localStorage.getItem(LS));
      if (saved === "en" || saved === "zh") return saved;
    } catch { /* no storage: follow the browser */ }
    const langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""];
    return /^zh\b/i.test(langs[0] || "") ? "zh" : "en";
  }
  let lang = pick();

  function t(key, vars) {
    const v = key in STR[lang] ? STR[lang][key] : STR.en[key];
    if (v === undefined) return key;
    if (typeof v === "function") return v(vars || {});
    if (typeof v !== "string" || !vars) return v;
    return v.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  }

  function apply(root = document) {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    document.title = t("title");
    for (const el of root.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
    for (const el of root.querySelectorAll("[data-i18n-html]")) el.innerHTML = t(el.dataset.i18nHtml);
    for (const el of root.querySelectorAll("[data-i18n-attr]")) {
      for (const pair of el.dataset.i18nAttr.split(/\s+/)) {
        const [attr, key] = pair.split(":");
        if (attr && key) el.setAttribute(attr, t(key));
      }
    }
  }

  function set(next) {
    if (next !== "en" && next !== "zh") return;
    lang = next;
    try { localStorage.setItem(LS, JSON.stringify(lang)); } catch { /* not remembered, still switched */ }
    apply();
    window.dispatchEvent(new CustomEvent("langchange", { detail: lang }));
  }

  window.I18N = {
    get lang() { return lang; },
    get locale() { return lang === "zh" ? "zh-CN" : "en"; },
    t, apply, set,
    toggle() { set(lang === "zh" ? "en" : "zh"); },
  };
  apply();
})();
