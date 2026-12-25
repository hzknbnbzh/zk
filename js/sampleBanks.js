(function (global) {
  'use strict';

  const SAMPLE_BANKS = [
    {
      id: 'bank_general_demo',
      name: '通用综合示例题库',
      description: '涵盖单选、多选、判断、填空、简答 5 种题型，涵盖百科常识与高效学习方法，开箱体验全功能。',
      builtin: true,
      createdAt: 1735000000000,
      questions: [
        {
          id: 'gen_001',
          type: 'single',
          chapter: '高效学习',
          stem: '根据艾宾浩斯遗忘曲线，遗忘在学习之后呈现出怎样的规律？',
          options: [
            { key: 'A', text: '先慢后快，后期遗忘迅速加剧' },
            { key: 'B', text: '匀速遗忘，每天遗忘比例相同' },
            { key: 'C', text: '先快后慢，初期遗忘速度最快' },
            { key: 'D', text: '完全随机，没有明显时间规律' }
          ],
          answer: 'C',
          explanation: '艾宾浩斯遗忘曲线表明，遗忘在学习之后立即开始，而且遗忘进程并不均匀，最初遗忘速度很快，以后逐渐缓慢，即“先快后慢”。因此及时复习和错题重刷最能巩固记忆。'
        },
        {
          id: 'gen_002',
          type: 'single',
          chapter: '自然科学',
          stem: '在标准大气压下，以下哪种物质在室温（25℃）时呈液态？',
          options: [
            { key: 'A', text: '钠（Na）' },
            { key: 'B', text: '汞（Hg）' },
            { key: 'C', text: '镓（Ga）' },
            { key: 'D', text: '铁（Fe）' }
          ],
          answer: 'B',
          explanation: '汞（水银）的熔点约为 -38.83℃，是常温常压下唯一呈液态的金属；镓的熔点约为 29.76℃，在 25℃ 室温下仍为固态（放在手心会熔化）。'
        },
        {
          id: 'gen_003',
          type: 'single',
          chapter: '人文历史',
          stem: '中国古代“四大发明”中，在北宋时期由毕昇发明改进的是哪一项？',
          options: [
            { key: 'A', text: '造纸术' },
            { key: 'B', text: '火药' },
            { key: 'C', text: '活字印刷术' },
            { key: 'D', text: '指南针' }
          ],
          answer: 'C',
          explanation: '北宋庆历年间，平民毕昇发明了胶泥活字印刷术，大大提高了印刷效率，沈括在《梦溪笔谈》中对此有详细记载。'
        },
        {
          id: 'gen_004',
          type: 'single',
          chapter: '生活常识',
          stem: '当室内发生油锅起火时，以下最安全有效的扑救做法是？',
          options: [
            { key: 'A', text: '迅速泼一盆冷水降温' },
            { key: 'B', text: '立刻用锅盖严密盖住并关闭燃气阀门' },
            { key: 'C', text: '用扇子大力扇风把火吹灭' },
            { key: 'D', text: '端起油锅快速跑到阳台' }
          ],
          answer: 'B',
          explanation: '油的密度比水小且沸点高，泼水会导致热油飞溅引发更大火势；用锅盖严密盖住能隔绝空气（窒息灭火），同时关闭火源是最安全正确的做法。'
        },
        {
          id: 'gen_005',
          type: 'multiple',
          chapter: '高效学习',
          stem: '以下哪些方法被认知科学研究证实能显著提升长期记忆效果？（多选）',
          options: [
            { key: 'A', text: '主动回忆（闭卷自测与刷题）' },
            { key: 'B', text: '间隔重复（分散在多天复习错题）' },
            { key: 'C', text: '费曼学习法（尝试用自己的话讲给别人听）' },
            { key: 'D', text: '考前通宵反复划线默读同一段文字' }
          ],
          answer: ['A', 'B', 'C'],
          explanation: '主动回忆（提取练习）、间隔重复和费曼输出法均能大幅强化神经提取路径；而单纯反复划线和被动重读属于低效学习策略，容易产生“熟悉错觉”。'
        },
        {
          id: 'gen_006',
          type: 'multiple',
          chapter: '自然科学',
          stem: '太阳系八大行星中，属于气态/冰巨行星（类木行星）的有哪些？（多选）',
          options: [
            { key: 'A', text: '木星' },
            { key: 'B', text: '火星' },
            { key: 'C', text: '土星' },
            { key: 'D', text: '海王星' }
          ],
          answer: ['A', 'C', 'D'],
          explanation: '太阳系内侧四颗（水星、金星、地球、火星）为类地岩石行星；外侧四颗（木星、土星为气态巨行星，天王星、海王星为冰巨行星）统称为类木行星/巨行星。'
        },
        {
          id: 'gen_007',
          type: 'multiple',
          chapter: '地理常识',
          stem: '以下哪些城市属于中国的直辖市？（多选）',
          options: [
            { key: 'A', text: '北京' },
            { key: 'B', text: '重庆' },
            { key: 'C', text: '深圳' },
            { key: 'D', text: '天津' }
          ],
          answer: ['A', 'B', 'D'],
          explanation: '中国共有四个直辖市：北京、上海、天津、重庆。深圳属于广东省副省级城市、经济特区，不是直辖市。'
        },
        {
          id: 'gen_008',
          type: 'judge',
          chapter: '自然科学',
          stem: '声音在真空中可以像光一样以高速传播。',
          answer: false,
          explanation: '声音是机械波，必须依赖固体、液体或气体等介质传播，在真空中无法传播；光属于电磁波，可以在真空中传播。'
        },
        {
          id: 'gen_009',
          type: 'judge',
          chapter: '人文历史',
          stem: '《史记》是中国历史上第一部纪传体通史，由西汉史学家司马迁撰写。',
          answer: true,
          explanation: '《史记》记载了上至上古传说中的黄帝时代、下至汉武帝太初四年间共 3000 多年的历史，被鲁迅誉为“史家之绝唱，无韵之离骚”。'
        },
        {
          id: 'gen_010',
          type: 'judge',
          chapter: '生活常识',
          stem: '人体的正常体温（腋下测量）通常在 36.0℃ 至 37.0℃ 之间。',
          answer: true,
          explanation: '成年人正常腋下体温一般为 36.0℃～37.0℃，受昼夜节律、运动和饮食等因素影响会有小幅波动。'
        },
        {
          id: 'gen_011',
          type: 'fill',
          chapter: '地理常识',
          stem: '中国最长的河流是___，世界最长的河流之一尼罗河位于___洲。',
          answer: ['长江', '非/非洲'],
          explanation: '长江全长约 6300 余公里，是中国第一长河、世界第三长河；尼罗河位于非洲东北部，注入地中海。'
        },
        {
          id: 'gen_012',
          type: 'fill',
          chapter: '自然科学',
          stem: '植物进行光合作用时，主要吸收空气中的___，并在光照下释放出___。',
          answer: ['二氧化碳/CO2', '氧气/O2'],
          explanation: '绿色植物利用叶绿体吸收光能，将二氧化碳和水转化为储存能量的有机物，并释放氧气。'
        },
        {
          id: 'gen_013',
          type: 'fill',
          chapter: '效率工具',
          stem: '番茄工作法中，一个标准专注工作周期通常为___分钟，随后短休 5 分钟。',
          answer: ['25/二十五'],
          explanation: '弗朗西斯科·西里洛提出的经典番茄工作法以 25 分钟专注 + 5 分钟短暂休息为一个基本单元，每完成 4 个番茄钟进行一次较长休息。'
        },
        {
          id: 'gen_014',
          type: 'short',
          chapter: '高效学习',
          stem: '请简述使用“错题本”时，为什么仅仅把错题抄下来效果不好？应该如何正确复盘错题？',
          answer: '仅仅抄写错题停留在机械整理，容易耗费时间却没有真正解决思维漏洞。正确复盘错题应做到：1）分析错误原因（概念不清、审题失误还是步骤遗漏）；2）提炼对应知识点与解题思路；3）结合间隔重复定期重做，直到脱离提示能够独立答对并移出错题本。',
          keywords: ['错误原因', '知识点', '间隔重复', '重做', '独立答对'],
          explanation: '刷题软件会自动帮你收录错题并记录重刷次数，你只需要把精力集中在“看懂解析 + 隔天独立重做”，答对达到次数后自动移出即可形成闭环。'
        },
        {
          id: 'gen_015',
          type: 'short',
          chapter: '生活常识',
          stem: '请简述什么是“温室效应”，以及人类活动如何加剧全球气候变暖？',
          answer: '温室效应是指大气中的二氧化碳、甲烷等温室气体允许太阳短波辐射穿透到达地表，却强烈吸收地表向外发射的长波红外辐射，从而使地球表面保持适宜温度的自然现象。人类大量燃烧化石燃料（煤、石油、天然气）以及过度砍伐森林，导致温室气体浓度急剧上升，热量难以散失，进而加剧全球变暖。',
          keywords: ['二氧化碳', '温室气体', '化石燃料', '红外辐射', '全球变暖'],
          explanation: '答题要点包含两层：第一层解释温室效应的物理保温机制，第二层说明化石燃料排放与森林减少导致温室气体增加。'
        }
      ]
    },
    {
      id: 'bank_cs_basics',
      name: '计算机与编程基础精选',
      description: '涵盖计算机网络、操作系统、数据结构、数据库与 Git，适合 IT 考证与面试八股文日常刷题。',
      builtin: true,
      createdAt: 1735000010000,
      questions: [
        {
          id: 'cs_001',
          type: 'single',
          chapter: '计算机网络',
          stem: 'HTTP 状态码中，表示“请求资源未找到（Not Found）”的是哪一个？',
          options: [
            { key: 'A', text: '301' },
            { key: 'B', text: '403' },
            { key: 'C', text: '404' },
            { key: 'D', text: '502' }
          ],
          answer: 'C',
          explanation: '301 为永久重定向，403 为禁止访问（Forbidden），404 为资源未找到（Not Found），502 为网关错误（Bad Gateway）。'
        },
        {
          id: 'cs_002',
          type: 'single',
          chapter: '数据结构',
          stem: '在长度为 n 的有序数组上进行二分查找，其最坏情况下的时间复杂度为？',
          options: [
            { key: 'A', text: 'O(1)' },
            { key: 'B', text: 'O(log n)' },
            { key: 'C', text: 'O(n)' },
            { key: 'D', text: 'O(n log n)' }
          ],
          answer: 'B',
          explanation: '二分查找每次比较都能将搜索区间缩小一半，最多经过 ⌊log₂n⌋ + 1 次比较即可结束，因此时间复杂度为 O(log n)。'
        },
        {
          id: 'cs_003',
          type: 'single',
          chapter: '操作系统',
          stem: '在操作系统中，关于进程（Process）和线程（Thread）的关系，下列说法正确的是？',
          options: [
            { key: 'A', text: '线程是资源分配的基本单位，进程是 CPU 调度的基本单位' },
            { key: 'B', text: '同一进程内的多个线程共享该进程的堆空间与打开的文件描述符' },
            { key: 'C', text: '不同线程之间拥有完全独立的虚拟地址空间' },
            { key: 'D', text: '一个进程只能包含一个线程' }
          ],
          answer: 'B',
          explanation: '进程是操作系统进行资源分配的基本单位，线程是 CPU 调度的基本单位。同一进程内的线程共享代码段、数据段、堆和文件描述符，但各自拥有独立的栈和寄存器上下文。'
        },
        {
          id: 'cs_004',
          type: 'multiple',
          chapter: '计算机网络',
          stem: '以下哪些协议工作在 TCP/IP 模型的应用层？（多选）',
          options: [
            { key: 'A', text: 'HTTP / HTTPS' },
            { key: 'B', text: 'DNS' },
            { key: 'C', text: 'IP' },
            { key: 'D', text: 'SSH' }
          ],
          answer: ['A', 'B', 'D'],
          explanation: 'HTTP、HTTPS、DNS、SSH、SMTP、FTP 均属于应用层协议；IP 属于网络层（网际层）协议。'
        },
        {
          id: 'cs_005',
          type: 'multiple',
          chapter: '数据库',
          stem: '关系型数据库事务的 ACID 特性包含以下哪几项？（多选）',
          options: [
            { key: 'A', text: '原子性（Atomicity）' },
            { key: 'B', text: '一致性（Consistency）' },
            { key: 'C', text: '隔离性（Isolation）' },
            { key: 'D', text: '持久性（Durability）' }
          ],
          answer: ['A', 'B', 'C', 'D'],
          explanation: 'ACID 四个字母分别对应：Atomicity（原子性）、Consistency（一致性）、Isolation（隔离性）和 Durability（持久性）。'
        },
        {
          id: 'cs_006',
          type: 'judge',
          chapter: '数据结构',
          stem: '栈（Stack）遵循“先进先出（FIFO）”原则，而队列（Queue）遵循“后进先出（LIFO）”原则。',
          answer: false,
          explanation: '恰好说反了！栈是后进先出（LIFO，Last In First Out），队列才是先进先出（FIFO，First In First Out）。'
        },
        {
          id: 'cs_007',
          type: 'judge',
          chapter: '计算机网络',
          stem: 'UDP 是面向无连接的传输层协议，不保证数据包按序到达，但传输开销比 TCP 更小。',
          answer: true,
          explanation: 'UDP 无需三次握手建立连接，首部仅 8 字节，无确认重传与拥塞控制机制，适合视频通话、DNS 查询等对实时性要求高的场景。'
        },
        {
          id: 'cs_008',
          type: 'fill',
          chapter: '计算机网络',
          stem: 'TCP 建立连接需要进行___次握手，断开连接通常需要进行___次挥手。',
          answer: ['3/三', '4/四'],
          explanation: 'TCP 通过三次握手（SYN -> SYN+ACK -> ACK）确认双方收发能力正常；因为 TCP 是全双工通信，双方需要分别关闭发送通道，因此断开连接需要四次挥手。'
        },
        {
          id: 'cs_009',
          type: 'fill',
          chapter: 'Git 工具',
          stem: '在 Git 中，将本地暂存区（Stage）的改动提交到本地仓库使用的命令是 git ___。',
          answer: ['commit'],
          explanation: '常用流程为：git add（工作区 -> 暂存区）、git commit（暂存区 -> 本地仓库）、git push（本地仓库 -> 远程仓库）。'
        },
        {
          id: 'cs_010',
          type: 'short',
          chapter: '计算机网络',
          stem: '请简述在浏览器输入一个网址并回车后，大致会发生哪些关键步骤？',
          answer: '1）DNS 解析：将域名解析为目标服务器的 IP 地址；2）建立连接：与服务器完成 TCP 三次握手（若为 HTTPS 还需进行 TLS/SSL 加密握手）；3）发送 HTTP 请求：浏览器组装请求头与路径发送至服务器；4）服务器处理并返回 HTTP 响应（HTML/CSS/JS 等资源）；5）浏览器解析渲染：构建 DOM 树与 CSSOM 树，合并为渲染树，执行布局（Layout）和绘制（Paint）呈现在屏幕上。',
          keywords: ['DNS', 'TCP', 'HTTP', 'DOM', '渲染'],
          explanation: '这是最经典的前端与网络综合题，按“寻址 -> 建连 -> 请求响应 -> 浏览器渲染”四段主线作答条理最清晰。'
        }
      ]
    }
  ];

  global.QUIZ_SAMPLE_BANKS = SAMPLE_BANKS;
})(window);
