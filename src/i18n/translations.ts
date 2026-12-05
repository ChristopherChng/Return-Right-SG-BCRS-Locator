/**
 * @fileoverview Multi-Language Translation Dictionary for ReturnRight SG.
 *
 * Provides concise, plain-language copy in Singapore's four common official languages:
 * 1. **English (`en`)**
 * 2. **Chinese / Mandarin (`zh`)** — 中文
 * 3. **Malay (`ms`)** — Bahasa Melayu
 * 4. **Tamil (`ta`)** — தமிழ்
 *
 * Every string is kept intentionally short and scannable for children, seniors, and mobile screens.
 *
 * Use Cases:
 * - Consumed by `LanguageContext` (`useLanguage`) across navigation, map, machine cards,
 *   3D walk HUD, receipt claim, deposit wallet, Singapore rankings, and profile views.
 */

import type { MachineStatus, SupportedLanguage } from '../types/bcrs.ts';

export interface TranslationDictionary {
  nav: {
    findMachine: string;
    findShort: string;
    receiptClaim: string;
    receiptShort: string;
    wallet: string;
    sgRankings: string;
    ranksShort: string;
    profile: string;
    signIn: string;
    googleSignIn: string;
    signingIn: string;
    bigTextOn: string;
    bigTextShort: string;
    language: string;
  };
  locator: {
    saveProgressBanner: string;
    mapTitle: string;
    machinesOpen: string;
    slotsLeft: string;
    loadingMachines: string;
    useMyGps: string;
    gpsActive: string;
    connecting: string;
    refresh: string;
    nearbyTitle: string;
    nearestTo: string;
    ofLabel: string;
    searchPlaceholder: string;
    allBcrsShort: string;
    allBcrsFull: string;
    fiftyPlusShort: string;
    fiftyPlusFull: string;
    available: string;
    nearestTag: string;
    bottlesCansLeft: string;
    leftSuffix: string;
    offline: string;
    coinsWalk: string;
    noMatches: string;
    resetFilters: string;
    showMore: string;
    showTop: string;
  };
  machine: {
    copy: string;
    copied: string;
    estimatedCapacity: string;
    spaceRemaining: string;
    plastic: string;
    cans: string;
    totalCapacity: string;
    walkAndEarn: string;
    walkQuestActive: string;
    route: string;
    hidePath: string;
    routing: string;
    returnShort: string;
    returnAtBcrs: string;
    walkingRoute: string;
    walkCoins: string;
    steps: string;
    status: Record<MachineStatus, string>;
    hintAvailable: string;
    hintFillingFast: string;
    hintFull: string;
    hintMaintenance: string;
  };
  hud: {
    tier: string;
    coinsMultiplier: string;
    coinsToNext: string;
    maxTier: string;
    ecoCoins: string;
    steps: string;
    dailyTasks: string;
    tasksReady: string;
    vouchers: string;
    walkQuest: string;
    arrived: string;
    enableGps: string;
    claimCoins: string;
  };
  world3d: {
    walk3d: string;
    map2d: string;
    info: string;
    stationInfo: string;
    howToWalk: string;
    howToTitle: string;
    step1Bold: string;
    step1Text: string;
    step2Bold: string;
    step2Text: string;
    step3Bold: string;
    step3Text: string;
    step4Bold: string;
    step4Text: string;
    gotIt: string;
    gpsWalk: string;
    coins: string;
  };
  scanner: {
    title: string;
    subtitle: string;
    step1: string;
    scanCamera: string;
    uploadPhoto: string;
    trySample: string;
    noReceiptYet: string;
    noReceiptHint: string;
    step2: string;
    instant: string;
    idleTip: string;
    approved: string;
    blocked: string;
    spendAtKopitiam: string;
    testDuplicate: string;
  };
  wallet: {
    depositWallet: string;
    recycledSuffix: string;
    scanReceipt: string;
    resetDemo: string;
    kopitiamQr: string;
    kopitiamQrHint: string;
    refreshQr: string;
    quickStallPay: string;
    tapToPay: string;
    stallName: string;
    amountSgd: string;
    payStall: string;
    recentActivity: string;
    records: string;
    noTransactions: string;
  };
  leaderboard: {
    title: string;
    subtitle: string;
    refresh: string;
    editAvatar: string;
    ecoCoins: string;
    bottles: string;
    steps: string;
    allSg: string;
    recyclers: string;
    you: string;
  };
  profile: {
    signInSync: string;
    saved: string;
    saving: string;
    seeRankings: string;
    signOut: string;
    ecoCoins: string;
    bottlesCans: string;
    healthySteps: string;
    walletCredits: string;
    avatarAndName: string;
    avatarSubtitle: string;
    yourName: string;
    chooseCharacter: string;
    bgColour: string;
    accessory: string;
    neighbourhood: string;
    showOnRankings: string;
    saveProfile: string;
    bigTextTitle: string;
    bigTextHint: string;
    bigTextOnBtn: string;
    bigTextOffBtn: string;
    languageTitle: string;
    languageHint: string;
    activePerks: string;
  };
}

export const TRANSLATIONS: Record<SupportedLanguage, TranslationDictionary> = {
  en: {
    nav: {
      findMachine: 'Find Machine',
      findShort: 'Find',
      receiptClaim: 'Receipt Claim',
      receiptShort: 'Receipt',
      wallet: 'Wallet',
      sgRankings: 'SG Rankings',
      ranksShort: 'Ranks',
      profile: 'Profile',
      signIn: 'Sign In',
      googleSignIn: 'Google Sign In',
      signingIn: 'Signing in...',
      bigTextOn: 'Big Text ON',
      bigTextShort: 'A+ Text',
      language: 'Language',
    },
    locator: {
      saveProgressBanner: 'Sign in with Google to save your coins & rank',
      mapTitle: 'Singapore BCRS Map',
      machinesOpen: 'BCRS machines open',
      slotsLeft: 'slots left',
      loadingMachines: 'Loading BCRS machines...',
      useMyGps: 'Use GPS',
      gpsActive: 'GPS Live',
      connecting: 'Finding...',
      refresh: 'Refresh',
      nearbyTitle: 'Nearby BCRS Machines Around Me',
      nearestTo: 'Nearest to',
      ofLabel: 'of',
      searchPlaceholder: 'Search mall, street, postal code...',
      allBcrsShort: 'All BCRS',
      allBcrsFull: 'All BCRS Machines',
      fiftyPlusShort: '50+ Left',
      fiftyPlusFull: '50+ Bottles',
      available: 'Available',
      nearestTag: 'Nearest',
      bottlesCansLeft: 'bottles & cans left',
      leftSuffix: 'left',
      offline: 'Offline',
      coinsWalk: 'coins walk',
      noMatches: 'No BCRS machines match your filter.',
      resetFilters: 'Reset Filters',
      showMore: 'Show More BCRS Machines',
      showTop: 'Show Top',
    },
    machine: {
      copy: 'Copy',
      copied: 'Copied',
      estimatedCapacity: 'Estimated Remaining Capacity',
      spaceRemaining: 'space left',
      plastic: 'Plastic',
      cans: 'Cans',
      totalCapacity: 'Max capacity',
      walkAndEarn: 'Walk & Earn',
      walkQuestActive: 'Walk Quest Active',
      route: 'Route',
      hidePath: 'Hide Path',
      routing: 'Routing...',
      returnShort: 'Return',
      returnAtBcrs: 'Return at BCRS Machine',
      walkingRoute: 'Walking Route',
      walkCoins: 'walk coins',
      steps: 'steps',
      status: {
        operational: 'Available',
        filling_fast: 'Filling Fast',
        full: 'Bin Full',
        maintenance: 'Maintenance',
      },
      hintAvailable: 'Plenty of space for bottles & cans.',
      hintFillingFast: 'Filling up — best for a small drop-off.',
      hintFull: 'Bin is full — pick a nearby machine.',
      hintMaintenance: 'Under maintenance — try another machine.',
    },
    hud: {
      tier: 'Tier',
      coinsMultiplier: 'Coins',
      coinsToNext: 'coins to next tier',
      maxTier: 'Max Tier',
      ecoCoins: 'Eco Coins',
      steps: 'Steps',
      dailyTasks: 'Daily Tasks',
      tasksReady: 'Tasks',
      vouchers: 'Vouchers',
      walkQuest: 'Walk Quest',
      arrived: 'Arrived!',
      enableGps: 'Enable GPS',
      claimCoins: 'Claim',
    },
    world3d: {
      walk3d: '3D Walk',
      map2d: 'Map',
      info: 'Info',
      stationInfo: 'Station Info',
      howToWalk: 'How to Walk',
      howToTitle: 'How to Walk in 3D',
      step1Bold: 'Tap a BCRS tower',
      step1Text: 'to see bottles left.',
      step2Bold: 'Drag',
      step2Text: 'to look around · tap Compass for North.',
      step3Bold: 'Walk with GPS',
      step3Text: '— your character moves with you.',
      step4Bold: 'Reach within 80 m',
      step4Text: 'to claim Eco Coins.',
      gotIt: 'Got It',
      gpsWalk: 'GPS Walk',
      coins: 'coins',
    },
    scanner: {
      title: 'Instant Receipt Claim',
      subtitle: 'Snap your BCRS paper slip to credit your wallet in seconds.',
      step1: '1. Add Receipt Photo',
      scanCamera: 'Scan with Camera',
      uploadPhoto: 'Upload Photo',
      trySample: 'Try Sample BCRS Receipt',
      noReceiptYet: 'No receipt yet',
      noReceiptHint: 'Take a photo or tap Try Sample above.',
      step2: '2. Auto-Verify & Credit',
      instant: 'Instant',
      idleTip: 'AI checks the S$0.10 deposit total, blocks duplicates, and credits your wallet immediately.',
      approved: 'Claim Approved & Credited',
      blocked: 'Claim Blocked',
      spendAtKopitiam: 'Spend at Kopitiam',
      testDuplicate: 'Test Duplicate Guard',
    },
    wallet: {
      depositWallet: 'Deposit Wallet',
      recycledSuffix: 'bottles & cans recycled',
      scanReceipt: 'Scan Receipt',
      resetDemo: 'Reset Demo',
      kopitiamQr: 'Kopitiam Payment QR',
      kopitiamQrHint: 'Show at any participating SGQR stall to pay.',
      refreshQr: 'Refresh QR',
      quickStallPay: 'Quick Stall Pay',
      tapToPay: 'Tap to pay',
      stallName: 'Stall Name',
      amountSgd: 'Amount (SGD)',
      payStall: 'Pay Stall',
      recentActivity: 'Recent Activity',
      records: 'records',
      noTransactions: 'No transactions yet.',
    },
    leaderboard: {
      title: 'Singapore Eco Champions',
      subtitle: 'Local recycling rankings across Singapore',
      refresh: 'Refresh',
      editAvatar: 'Edit Avatar',
      ecoCoins: 'Eco Coins',
      bottles: 'Bottles',
      steps: 'Steps',
      allSg: 'All SG',
      recyclers: 'recyclers',
      you: 'You',
    },
    profile: {
      signInSync: 'Sign in to sync across devices',
      saved: 'Saved',
      saving: 'Saving...',
      seeRankings: 'SG Rankings',
      signOut: 'Sign Out',
      ecoCoins: 'Eco Coins',
      bottlesCans: 'Bottles & Cans',
      healthySteps: 'Healthy Steps',
      walletCredits: 'Wallet',
      avatarAndName: 'Avatar & Name',
      avatarSubtitle: 'Pick your character, colour & display name.',
      yourName: '1. Your Name',
      chooseCharacter: '2. Choose Character',
      bgColour: '3. Colour',
      accessory: '4. Accessory',
      neighbourhood: '5. Singapore Neighbourhood',
      showOnRankings: 'Show on Singapore Rankings',
      saveProfile: 'Save Profile',
      bigTextTitle: 'Easy-Read Big Text',
      bigTextHint: 'Larger text & buttons for seniors and kids.',
      bigTextOnBtn: 'Big Text is ON',
      bigTextOffBtn: 'Turn ON Big Text',
      languageTitle: 'Language / 语言',
      languageHint: 'Switch app language anytime.',
      activePerks: 'Your Tier Perks',
    },
  },

  zh: {
    nav: {
      findMachine: '找回收机',
      findShort: '找机',
      receiptClaim: '收据兑换',
      receiptShort: '收据',
      wallet: '钱包',
      sgRankings: '新加坡排行',
      ranksShort: '排行',
      profile: '个人资料',
      signIn: '登录',
      googleSignIn: 'Google 登录',
      signingIn: '登录中...',
      bigTextOn: '大字已开',
      bigTextShort: 'A+ 大字',
      language: '语言',
    },
    locator: {
      saveProgressBanner: '使用 Google 登录以保存您的环保币和排名',
      mapTitle: '新加坡 BCRS 回收地图',
      machinesOpen: '台 BCRS 机器可用',
      slotsLeft: '个空位',
      loadingMachines: '正在加载 BCRS 机器...',
      useMyGps: '定位',
      gpsActive: 'GPS 已开',
      connecting: '定位中...',
      refresh: '刷新',
      nearbyTitle: '我附近的 BCRS 机器',
      nearestTo: '靠近',
      ofLabel: '共',
      searchPlaceholder: '搜索商场、街道或邮编...',
      allBcrsShort: '全部机器',
      allBcrsFull: '全部 BCRS 机器',
      fiftyPlusShort: '50+ 空位',
      fiftyPlusFull: '50+ 瓶位',
      available: '可用',
      nearestTag: '最近',
      bottlesCansLeft: '个瓶罐空位',
      leftSuffix: '剩余',
      offline: '暂停服务',
      coinsWalk: '币步行奖',
      noMatches: '没有符合条件的 BCRS 机器。',
      resetFilters: '重置筛选',
      showMore: '显示更多 BCRS 机器',
      showTop: '只看前',
    },
    machine: {
      copy: '复制',
      copied: '已复制',
      estimatedCapacity: '预计剩余容量',
      spaceRemaining: '剩余空间',
      plastic: '塑料瓶',
      cans: '金属罐',
      totalCapacity: '总容量',
      walkAndEarn: '步行赚取',
      walkQuestActive: '步行任务进行中',
      route: '路线',
      hidePath: '隐藏路线',
      routing: '规划中...',
      returnShort: '投放',
      returnAtBcrs: '在 BCRS 机器投放',
      walkingRoute: '步行路线',
      walkCoins: '步行环保币',
      steps: '步',
      status: {
        operational: '可用',
        filling_fast: '快满了',
        full: '已满',
        maintenance: '维护中',
      },
      hintAvailable: '空位充足，可放心投放瓶罐。',
      hintFillingFast: '即将装满，适合少量投放。',
      hintFull: '回收箱已满，请选择附近机器。',
      hintMaintenance: '设备维护中，请选择其他机器。',
    },
    hud: {
      tier: '等级',
      coinsMultiplier: '环保币',
      coinsToNext: '币升下一级',
      maxTier: '最高等级',
      ecoCoins: '环保币',
      steps: '步数',
      dailyTasks: '每日任务',
      tasksReady: '任务',
      vouchers: '礼券',
      walkQuest: '步行任务',
      arrived: '已到达！',
      enableGps: '开启 GPS',
      claimCoins: '领取',
    },
    world3d: {
      walk3d: '3D 步行',
      map2d: '地图',
      info: '详情',
      stationInfo: '机器信息',
      howToWalk: '步行指南',
      howToTitle: '3D 步行玩法',
      step1Bold: '点击 BCRS 机器',
      step1Text: '查看剩余空位与地址。',
      step2Bold: '拖动画面',
      step2Text: '旋转视角 · 点指南针朝北。',
      step3Bold: '开启 GPS 步行',
      step3Text: '— 角色会随您真实移动。',
      step4Bold: '走到 80 米内',
      step4Text: '即可领取环保币奖励。',
      gotIt: '知道了',
      gpsWalk: 'GPS 步行',
      coins: '币',
    },
    scanner: {
      title: '收据秒速兑换',
      subtitle: '拍摄 BCRS 纸质收据，几秒内直接存入钱包。',
      step1: '1. 添加收据照片',
      scanCamera: '拍照扫描',
      uploadPhoto: '上传照片',
      trySample: '试用示例 BCRS 收据',
      noReceiptYet: '尚未扫描收据',
      noReceiptHint: '点击拍照或上方示例收据。',
      step2: '2. 自动核验并入账',
      instant: '即时',
      idleTip: 'AI 自动核对每瓶 S$0.10 押金、防止重复兑换并立即入账。',
      approved: '核验通过并已入账',
      blocked: '核验未通过',
      spendAtKopitiam: '去咖啡店付款',
      testDuplicate: '测试防重复扫描',
    },
    wallet: {
      depositWallet: '押金钱包',
      recycledSuffix: '个瓶罐已回收',
      scanReceipt: '扫描收据',
      resetDemo: '重置演示',
      kopitiamQr: '咖啡店付款二维码',
      kopitiamQrHint: '在合作 SGQR 摊位出示即可付款。',
      refreshQr: '刷新二维码',
      quickStallPay: '快捷摊位付款',
      tapToPay: '点击付款',
      stallName: '摊位名称',
      amountSgd: '金额 (SGD)',
      payStall: '付款',
      recentActivity: '最近记录',
      records: '笔记录',
      noTransactions: '暂无记录。',
    },
    leaderboard: {
      title: '新加坡环保达人榜',
      subtitle: '新加坡本地社区回收排行',
      refresh: '刷新',
      editAvatar: '换头像',
      ecoCoins: '环保币',
      bottles: '瓶罐数',
      steps: '步数',
      allSg: '全岛',
      recyclers: '位环保达人',
      you: '您',
    },
    profile: {
      signInSync: '登录以同步多设备进度',
      saved: '已保存',
      saving: '保存中...',
      seeRankings: '查看排行',
      signOut: '退出登录',
      ecoCoins: '环保币',
      bottlesCans: '瓶罐数',
      healthySteps: '健康步数',
      walletCredits: '钱包余额',
      avatarAndName: '头像与昵称',
      avatarSubtitle: '选择您喜欢的角色、颜色和名字。',
      yourName: '1. 您的名字',
      chooseCharacter: '2. 选择角色',
      bgColour: '3. 背景颜色',
      accessory: '4. 趣味配饰',
      neighbourhood: '5. 新加坡社区',
      showOnRankings: '在新加坡排行榜显示我的头像',
      saveProfile: '保存资料',
      bigTextTitle: '大字易读模式',
      bigTextHint: '放大字体与按钮，长辈与小孩更易阅读。',
      bigTextOnBtn: '大字模式已开启',
      bigTextOffBtn: '开启大字模式',
      languageTitle: '语言 / Language',
      languageHint: '随时切换应用语言。',
      activePerks: '当前等级福利',
    },
  },

  ms: {
    nav: {
      findMachine: 'Cari Mesin',
      findShort: 'Cari',
      receiptClaim: 'Tuntut Resit',
      receiptShort: 'Resit',
      wallet: 'Dompet',
      sgRankings: 'Kedudukan SG',
      ranksShort: 'Carta',
      profile: 'Profil',
      signIn: 'Log Masuk',
      googleSignIn: 'Log Masuk Google',
      signingIn: 'Sedang masuk...',
      bigTextOn: 'Teks Besar',
      bigTextShort: 'A+ Teks',
      language: 'Bahasa',
    },
    locator: {
      saveProgressBanner: 'Log masuk Google untuk simpan syiling & kedudukan anda',
      mapTitle: 'Peta BCRS Singapura',
      machinesOpen: 'mesin BCRS dibuka',
      slotsLeft: 'ruang tinggal',
      loadingMachines: 'Memuatkan mesin BCRS...',
      useMyGps: 'Guna GPS',
      gpsActive: 'GPS Aktif',
      connecting: 'Mencari...',
      refresh: 'Segar Semula',
      nearbyTitle: 'Mesin BCRS Berdekatan Saya',
      nearestTo: 'Terdekat dengan',
      ofLabel: 'drp',
      searchPlaceholder: 'Cari pusat beli-belah, jalan, poskod...',
      allBcrsShort: 'Semua BCRS',
      allBcrsFull: 'Semua Mesin BCRS',
      fiftyPlusShort: '50+ Ruang',
      fiftyPlusFull: '50+ Botol',
      available: 'Tersedia',
      nearestTag: 'Terdekat',
      bottlesCansLeft: 'botol & tin tinggal',
      leftSuffix: 'tinggal',
      offline: 'Luar Talian',
      coinsWalk: 'syiling jalan',
      noMatches: 'Tiada mesin BCRS sepadan.',
      resetFilters: 'Set Semula',
      showMore: 'Tunjuk Lagi Mesin BCRS',
      showTop: 'Tunjuk Top',
    },
    machine: {
      copy: 'Salin',
      copied: 'Disalin',
      estimatedCapacity: 'Anggaran Ruang Tinggal',
      spaceRemaining: 'ruang tinggal',
      plastic: 'Plastik',
      cans: 'Tin',
      totalCapacity: 'Had penuh',
      walkAndEarn: 'Jalan & Dapat',
      walkQuestActive: 'Misi Jalan Aktif',
      route: 'Laluan',
      hidePath: 'Tutup Laluan',
      routing: 'Mencari...',
      returnShort: 'Pulang',
      returnAtBcrs: 'Pulang di Mesin BCRS',
      walkingRoute: 'Laluan Berjalan',
      walkCoins: 'syiling jalan',
      steps: 'langkah',
      status: {
        operational: 'Tersedia',
        filling_fast: 'Hampir Penuh',
        full: 'Penuh',
        maintenance: 'Selenggara',
      },
      hintAvailable: 'Banyak ruang untuk botol & tin.',
      hintFillingFast: 'Hampir penuh — sesuai untuk jumlah kecil.',
      hintFull: 'Tong penuh — pilih mesin berdekatan.',
      hintMaintenance: 'Sedang diselenggara — cuba mesin lain.',
    },
    hud: {
      tier: 'Tahap',
      coinsMultiplier: 'Syiling',
      coinsToNext: 'syiling ke tahap baru',
      maxTier: 'Tahap Maksimum',
      ecoCoins: 'Syiling Eko',
      steps: 'Langkah',
      dailyTasks: 'Tugas Harian',
      tasksReady: 'Tugas',
      vouchers: 'Baucar',
      walkQuest: 'Misi Jalan',
      arrived: 'Sudah Tiba!',
      enableGps: 'Aktifkan GPS',
      claimCoins: 'Tuntut',
    },
    world3d: {
      walk3d: 'Jalan 3D',
      map2d: 'Peta',
      info: 'Info',
      stationInfo: 'Info Mesin',
      howToWalk: 'Cara Jalan',
      howToTitle: 'Cara Guna Peta 3D',
      step1Bold: 'Tekan menara BCRS',
      step1Text: 'untuk lihat ruang botol.',
      step2Bold: 'Seret skrin',
      step2Text: 'untuk lihat sekeliling · tekan Kompas.',
      step3Bold: 'Jalan dengan GPS',
      step3Text: '— watak anda bergerak bersama anda.',
      step4Bold: 'Tiba dalam 80 m',
      step4Text: 'untuk tuntut Syiling Eko.',
      gotIt: 'Faham',
      gpsWalk: 'Jalan GPS',
      coins: 'syiling',
    },
    scanner: {
      title: 'Tuntut Resit Segera',
      subtitle: 'Tangkap gambar resit BCRS untuk kredit terus ke dompet.',
      step1: '1. Tambah Gambar Resit',
      scanCamera: 'Imbas Kamera',
      uploadPhoto: 'Muat Naik',
      trySample: 'Cuba Resit Contoh BCRS',
      noReceiptYet: 'Tiada resit lagi',
      noReceiptHint: 'Ambil gambar atau cuba resit contoh.',
      step2: '2. Semak & Kredit Automatik',
      instant: 'Segera',
      idleTip: 'AI menyemak deposit S$0.10, menyekat resit berganda, dan mengkredit dompet terus.',
      approved: 'Diluluskan & Dikreditkan',
      blocked: 'Tuntutan Disekat',
      spendAtKopitiam: 'Bayar di Kopitiam',
      testDuplicate: 'Uji Sekatan Berganda',
    },
    wallet: {
      depositWallet: 'Dompet Deposit',
      recycledSuffix: 'botol & tin dikitar semula',
      scanReceipt: 'Imbas Resit',
      resetDemo: 'Set Demo',
      kopitiamQr: 'QR Bayaran Kopitiam',
      kopitiamQrHint: 'Tunjuk di gerai SGQR untuk membayar.',
      refreshQr: 'Segar QR',
      quickStallPay: 'Bayar Gerai Pantas',
      tapToPay: 'Tekan bayar',
      stallName: 'Nama Gerai',
      amountSgd: 'Jumlah (SGD)',
      payStall: 'Bayar',
      recentActivity: 'Aktiviti Terkini',
      records: 'rekod',
      noTransactions: 'Tiada transaksi lagi.',
    },
    leaderboard: {
      title: 'Juara Eko Singapura',
      subtitle: 'Kedudukan kitar semula tempatan Singapura',
      refresh: 'Segar Semula',
      editAvatar: 'Ubah Avatar',
      ecoCoins: 'Syiling Eko',
      bottles: 'Botol',
      steps: 'Langkah',
      allSg: 'Semua SG',
      recyclers: 'peserta',
      you: 'Anda',
    },
    profile: {
      signInSync: 'Log masuk untuk simpan merentas peranti',
      saved: 'Disimpan',
      saving: 'Menyimpan...',
      seeRankings: 'Kedudukan SG',
      signOut: 'Log Keluar',
      ecoCoins: 'Syiling Eko',
      bottlesCans: 'Botol & Tin',
      healthySteps: 'Langkah Sihat',
      walletCredits: 'Dompet',
      avatarAndName: 'Avatar & Nama',
      avatarSubtitle: 'Pilih watak, warna & nama paparan anda.',
      yourName: '1. Nama Anda',
      chooseCharacter: '2. Pilih Watak',
      bgColour: '3. Warna',
      accessory: '4. Aksesori',
      neighbourhood: '5. Kawasan Singapura',
      showOnRankings: 'Papar di Kedudukan Singapura',
      saveProfile: 'Simpan Profil',
      bigTextTitle: 'Mod Teks Besar',
      bigTextHint: 'Tulisan & butang lebih besar untuk warga emas & kanak-kanak.',
      bigTextOnBtn: 'Teks Besar AKTIF',
      bigTextOffBtn: 'Aktifkan Teks Besar',
      languageTitle: 'Bahasa / Language',
      languageHint: 'Tukar bahasa aplikasi bila-bila masa.',
      activePerks: 'Ganjaran Tahap Anda',
    },
  },

  ta: {
    nav: {
      findMachine: 'இயந்திரம்',
      findShort: 'தேடு',
      receiptClaim: 'ரசீது உரிமை',
      receiptShort: 'ரசீது',
      wallet: 'பணப்பை',
      sgRankings: 'சிங்கப்பூர் வரிசை',
      ranksShort: 'வரிசை',
      profile: 'சுயவிவரம்',
      signIn: 'உள்நுழை',
      googleSignIn: 'Google உள்நுழைவு',
      signingIn: 'நுழைகிறது...',
      bigTextOn: 'பெரிய எழுத்து',
      bigTextShort: 'A+ எழுத்து',
      language: 'மொழி',
    },
    locator: {
      saveProgressBanner: 'உங்கள் நாணயங்கள் & வரிசையை சேமிக்க Google-இல் உள்நுழையவும்',
      mapTitle: 'சிங்கப்பூர் BCRS வரைபடம்',
      machinesOpen: 'BCRS இயந்திரங்கள் திறந்தன',
      slotsLeft: 'இடங்கள் உள்ளன',
      loadingMachines: 'BCRS இயந்திரங்கள் ஏற்றப்படுகின்றன...',
      useMyGps: 'GPS',
      gpsActive: 'GPS இயக்கம்',
      connecting: 'தேடுகிறது...',
      refresh: 'புதுப்பி',
      nearbyTitle: 'என் அருகிலுள்ள BCRS இயந்திரங்கள்',
      nearestTo: 'அருகில்',
      ofLabel: '/',
      searchPlaceholder: 'மால், தெரு, அஞ்சல் குறியீடு தேடு...',
      allBcrsShort: 'அனைத்து BCRS',
      allBcrsFull: 'அனைத்து BCRS இயந்திரங்கள்',
      fiftyPlusShort: '50+ இடம்',
      fiftyPlusFull: '50+ பாட்டில்கள்',
      available: 'கிடைக்கும்',
      nearestTag: 'மிக அருகில்',
      bottlesCansLeft: 'பாட்டில்கள் & கேன்கள்',
      leftSuffix: 'மீதம்',
      offline: 'செயலில் இல்லை',
      coinsWalk: 'நடை நாணயம்',
      noMatches: 'பொருந்தும் BCRS இயந்திரங்கள் இல்லை.',
      resetFilters: 'மீட்டமை',
      showMore: 'மேலும் BCRS இயந்திரங்கள்',
      showTop: 'முதல்',
    },
    machine: {
      copy: 'நகலெடு',
      copied: 'நகலானது',
      estimatedCapacity: 'மீதமுள்ள கொள்ளளவு',
      spaceRemaining: 'இடம் மீதம்',
      plastic: 'பிளாஸ்டிக்',
      cans: 'கேன்கள்',
      totalCapacity: 'மொத்த கொள்ளளவு',
      walkAndEarn: 'நடந்து பெறு',
      walkQuestActive: 'நடை பணி நடக்கிறது',
      route: 'வழி',
      hidePath: 'வழி மறை',
      routing: 'தேடுகிறது...',
      returnShort: 'திருப்பு',
      returnAtBcrs: 'BCRS இயந்திரத்தில் போடு',
      walkingRoute: 'நடை வழி',
      walkCoins: 'நடை நாணயங்கள்',
      steps: 'அடிகள்',
      status: {
        operational: 'கிடைக்கும்',
        filling_fast: 'நிரம்புகிறது',
        full: 'நிரம்பியது',
        maintenance: 'பராமரிப்பு',
      },
      hintAvailable: 'பாட்டில்கள் & கேன்களுக்கு நிறைய இடம் உள்ளது.',
      hintFillingFast: 'விரைவில் நிரம்புகிறது — சிறிய அளவுக்கு சிறந்தது.',
      hintFull: 'தொட்டி நிரம்பியது — அருகிலுள்ள இயந்திரத்தை தேர்வு செய்க.',
      hintMaintenance: 'பராமரிப்பில் உள்ளது — வேறு இயந்திரத்தை முயற்சிக்கவும்.',
    },
    hud: {
      tier: 'நிலை',
      coinsMultiplier: 'நாணயம்',
      coinsToNext: 'நாணயங்கள் அடுத்த நிலைக்கு',
      maxTier: 'உச்ச நிலை',
      ecoCoins: 'சுற்றுச்சூழல் நாணயம்',
      steps: 'அடிகள்',
      dailyTasks: 'தினசரி பணி',
      tasksReady: 'பணிகள்',
      vouchers: 'வவுச்சர்',
      walkQuest: 'நடை பணி',
      arrived: 'வந்துவிட்டீர்கள்!',
      enableGps: 'GPS இயக்கு',
      claimCoins: 'பெறுக',
    },
    world3d: {
      walk3d: '3D நடை',
      map2d: 'வரைபடம்',
      info: 'தகவல்',
      stationInfo: 'இயந்திர தகவல்',
      howToWalk: 'நடக்கும் முறை',
      howToTitle: '3D நடை வழிகாட்டி',
      step1Bold: 'BCRS கோபுரத்தை தட்டவும்',
      step1Text: 'மீதமுள்ள இடத்தை அறிய.',
      step2Bold: 'திரையை நகர்த்தவும்',
      step2Text: 'சுற்றி பார்க்க · திசைகாட்டி தட்டவும்.',
      step3Bold: 'GPS மூலம் நடக்கவும்',
      step3Text: '— உங்கள் கதாபாத்திரம் உங்களுடன் நகரும்.',
      step4Bold: '80 மீக்குள் செல்லவும்',
      step4Text: 'நாணயங்களைப் பெற.',
      gotIt: 'புரிந்தது',
      gpsWalk: 'GPS நடை',
      coins: 'நாணயம்',
    },
    scanner: {
      title: 'உடனடி ரசீது உரிமை',
      subtitle: 'BCRS ரசீதை புகைப்படம் எடுத்து உடனே பணப்பையில் சேர்க்கவும்.',
      step1: '1. ரசீது படம் சேர்க்கவும்',
      scanCamera: 'கேமரா ஸ்கேன்',
      uploadPhoto: 'படம் பதிவேற்று',
      trySample: 'மாதிரி BCRS ரசீது முயற்சி',
      noReceiptYet: 'ரசீது இன்னும் இல்லை',
      noReceiptHint: 'படம் எடுக்கவும் அல்லது மாதிரியை முயற்சிக்கவும்.',
      step2: '2. தானியங்கி சரிபார்ப்பு',
      instant: 'உடனடி',
      idleTip: 'AI S$0.10 தொகையை சரிபார்த்து, நகல்களைத் தடுத்து உடனே பணப்பையில் சேர்க்கிறது.',
      approved: 'அங்கீகரிக்கப்பட்டது',
      blocked: 'தடுக்கப்பட்டது',
      spendAtKopitiam: 'காப்பிக்கடையில் செலவிடு',
      testDuplicate: 'நகல் தடுப்பு சோதனை',
    },
    wallet: {
      depositWallet: 'வைப்பு பணப்பை',
      recycledSuffix: 'பாட்டில்கள் & கேன்கள் மறுசுழற்சி',
      scanReceipt: 'ரசீது ஸ்கேன்',
      resetDemo: 'மீட்டமை',
      kopitiamQr: 'காப்பிக்கடை QR',
      kopitiamQrHint: 'SGQR கடைகளில் காட்டி பணம் செலுத்தவும்.',
      refreshQr: 'QR புதுப்பி',
      quickStallPay: 'விரைவு கடை பணம்',
      tapToPay: 'தட்டி செலுத்து',
      stallName: 'கடை பெயர்',
      amountSgd: 'தொகை (SGD)',
      payStall: 'செலுத்து',
      recentActivity: 'சமீபத்திய பரிவர்த்தனை',
      records: 'பதிவுகள்',
      noTransactions: 'பரிவர்த்தனைகள் இல்லை.',
    },
    leaderboard: {
      title: 'சிங்கப்பூர் சுற்றுச்சூழல் சாம்பியன்கள்',
      subtitle: 'சிங்கப்பூர் உள்ளூர் மறுசுழற்சி தரவரிசை',
      refresh: 'புதுப்பி',
      editAvatar: 'அவதார் மாற்று',
      ecoCoins: 'நாணயம்',
      bottles: 'பாட்டில்',
      steps: 'அடிகள்',
      allSg: 'அனைத்து SG',
      recyclers: 'பங்கேற்பாளர்கள்',
      you: 'நீங்கள்',
    },
    profile: {
      signInSync: 'சாதனங்களில் சேமிக்க உள்நுழையவும்',
      saved: 'சேமிக்கப்பட்டது',
      saving: 'சேமிக்கிறது...',
      seeRankings: 'தரவரிசை',
      signOut: 'வெளியேறு',
      ecoCoins: 'நாணயம்',
      bottlesCans: 'பாட்டில் & கேன்',
      healthySteps: 'ஆரோக்கிய அடிகள்',
      walletCredits: 'பணப்பை',
      avatarAndName: 'அவதார் & பெயர்',
      avatarSubtitle: 'உங்கள் கதாபாத்திரம், நிறம் & பெயரைத் தேர்வு செய்க.',
      yourName: '1. உங்கள் பெயர்',
      chooseCharacter: '2. கதாபாத்திரம்',
      bgColour: '3. நிறம்',
      accessory: '4. அணி',
      neighbourhood: '5. சிங்கப்பூர் பகுதி',
      showOnRankings: 'சிங்கப்பூர் தரவரிசையில் காட்டு',
      saveProfile: 'சுயவிவரம் சேமி',
      bigTextTitle: 'பெரிய எழுத்து முறை',
      bigTextHint: 'முதியவர்கள் & குழந்தைகளுக்கு பெரிய எழுத்துகள்.',
      bigTextOnBtn: 'பெரிய எழுத்து இயக்கம்',
      bigTextOffBtn: 'பெரிய எழுத்து இயக்கு',
      languageTitle: 'மொழி / Language',
      languageHint: 'எப்போதும் மொழியை மாற்றலாம்.',
      activePerks: 'உங்கள் நிலை சலுகைகள்',
    },
  },
};

/**
 * Returns the localized dictionary for the requested Singapore language code.
 *
 * @param language - Active language code (`en`, `zh`, `ms`, or `ta`).
 * @returns Strongly typed translation dictionary.
 */
export function getTranslations(language: SupportedLanguage): TranslationDictionary {
  return TRANSLATIONS[language] ?? TRANSLATIONS.en;
}
