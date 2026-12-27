(function (global) {
  'use strict';

  const bank = {
    id: 'bank_engineering_ethics_60',
    name: '工程伦理复习资料（60题）',
    description: '完整收录《工程伦理复习资料》全部 60 题（单项选择题 30 题 + 多项选择题 10 题 + 判断题 20 题），支持按题型刷题、背题双栏浏览与错题自动移出。',
    builtin: true,
    autoActivate: true,
    createdAt: 1735300000000,
    questions: [
      /* ==================== 一、单项选择题（30 题） ==================== */
      {
        id: 'ee_s01',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 1~15',
        stem: '1. 第四次工业革命的时代特征通常概括为（ ）。',
        options: [
          { key: 'A', text: '蒸汽时代' },
          { key: 'B', text: '电气时代' },
          { key: 'C', text: '信息时代' },
          { key: 'D', text: '智能时代、绿色时代' }
        ],
        answer: 'D',
        explanation: '前三次工业革命分别对应蒸汽时代、电气时代和信息时代，第四次工业革命以人工智能、数字化与低碳可持续发展为核心，通常概括为智能时代、绿色时代。'
      },
      {
        id: 'ee_s02',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 1~15',
        stem: '2. 工程伦理较为准确的界定是（ ）。',
        options: [
          { key: 'A', text: '只研究工程师个人收入问题' },
          { key: 'B', text: '从善或正当的视角研究人和物以及环境之间的关系，并研究由此影响的人与人之间的关系' },
          { key: 'C', text: '只研究工程技术标准' },
          { key: 'D', text: '只研究企业利润最大化' }
        ],
        answer: 'B',
        explanation: '工程伦理立足于“善”或“正当”的价值视角，关注人—物—环境关系及由此衍生的人与人之间的伦理关系。'
      },
      {
        id: 'ee_s03',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 1~15',
        stem: '3. 下列不属于全人类共同价值的是（ ）。',
        options: [
          { key: 'A', text: '和平、发展' },
          { key: 'B', text: '公平、正义' },
          { key: 'C', text: '民主、自由' },
          { key: 'D', text: '效率至上' }
        ],
        answer: 'D',
        explanation: '全人类共同价值包括和平、发展、公平、正义、民主、自由，“效率至上”不属于全人类共同价值。'
      },
      {
        id: 'ee_s04',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 1~15',
        stem: '4. 黄金法则的儒家版本是（ ）。',
        options: [
          { key: 'A', text: '己所不欲，勿施于人' },
          { key: 'B', text: '人不为己，天诛地灭' },
          { key: 'C', text: '各人自扫门前雪' },
          { key: 'D', text: '以牙还牙，以眼还眼' }
        ],
        answer: 'A',
        explanation: '“己所不欲，勿施于人”出自《论语》，是伦理黄金法则（推己及人、相互尊重）的经典儒家表述。'
      },
      {
        id: 'ee_s05',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 1~15',
        stem: '5. 权利理论中，生命权、身体完整性和心理健康通常属于（ ）。',
        options: [
          { key: 'A', text: '第一等级权利' },
          { key: 'B', text: '第二等级权利' },
          { key: 'C', text: '第三等级权利' },
          { key: 'D', text: '不属于权利' }
        ],
        answer: 'A',
        explanation: '生命权、身体完整性和心理健康是人类生存最根本的前提，在权利层级中属于优先保障的第一等级权利。'
      },
      {
        id: 'ee_s06',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 1~15',
        stem: '6. 哈里斯提出的划界法主要用于（ ）。',
        options: [
          { key: 'A', text: '计算工程成本' },
          { key: 'B', text: '分析概念应用问题' },
          { key: 'C', text: '评估工程利润' },
          { key: 'D', text: '设计施工图纸' }
        ],
        answer: 'B',
        explanation: '划界法（Line-drawing）通过在明确可接受与明确不可接受的范例之间定位待判情形，主要用于分析伦理概念在实际情境中的应用边界问题。'
      },
      {
        id: 'ee_s07',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 1~15',
        stem: '7. 经权说中“权不离经”强调的是（ ）。',
        options: [
          { key: 'A', text: '变通可以完全不要原则' },
          { key: 'B', text: '变通不能超越常理和规矩' },
          { key: 'C', text: '只守原则，绝不权变' },
          { key: 'D', text: '权变就是见风使舵' }
        ],
        answer: 'B',
        explanation: '“经”指常理原则，“权”指灵活变通；“权不离经”强调在遵循基本伦理原则与规矩的前提下合理变通，不可突破底线。'
      },
      {
        id: 'ee_s08',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 1~15',
        stem: '8. 我国国家标准、行业标准和地方标准的复审周期一般不超过（ ）。',
        options: [
          { key: 'A', text: '1 年' },
          { key: 'B', text: '3 年' },
          { key: 'C', text: '5 年' },
          { key: 'D', text: '10 年' }
        ],
        answer: 'C',
        explanation: '按照《中华人民共和国标准化法》相关规定，国家标准、行业标准和地方标准的复审周期一般不超过 5 年。'
      },
      {
        id: 'ee_s09',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 1~15',
        stem: '9. 下列不属于风险可接受性考虑因素的是（ ）。',
        options: [
          { key: 'A', text: '风险的知情同意程度' },
          { key: 'B', text: '风险收益超出损失和危险的程度' },
          { key: 'C', text: '风险和收益公平分配的程度' },
          { key: 'D', text: '风险是否完全由专家决定' }
        ],
        answer: 'D',
        explanation: '风险可接受性需综合知情同意、收益与损失权衡及公平分配等因素，不能仅由专家单方面决定，还需兼顾公众与利益相关方视角。'
      },
      {
        id: 'ee_s10',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 1~15',
        stem: '10. “邻避效应”从伦理上看本质上涉及（ ）。',
        options: [
          { key: 'A', text: '技术先进性不足' },
          { key: 'B', text: '社会公平和风险收益分配问题' },
          { key: 'C', text: '企业利润过低' },
          { key: 'D', text: '工程标准过高' }
        ],
        answer: 'B',
        explanation: '邻避设施通常惠及全社会而将风险和成本集中在周边居民身上，伦理本质在于社会公平与风险—收益的合理分配及补偿。'
      },
      {
        id: 'ee_s11',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 1~15',
        stem: '11. 负责任创新的“四维度模型”包括预测、反思、协商和（ ）。',
        options: [
          { key: 'A', text: '反馈' },
          { key: 'B', text: '垄断' },
          { key: 'C', text: '保密' },
          { key: 'D', text: '扩张' }
        ],
        answer: 'A',
        explanation: '负责任创新（RRI）四维度模型包含预测（Anticipation）、反思（Reflexivity）、协商/包容（Inclusion/Deliberation）和反馈/响应（Responsiveness）。'
      },
      {
        id: 'ee_s12',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 1~15',
        stem: '12. 关于守正与创新的关系，正确的是（ ）。',
        options: [
          { key: 'A', text: '守正是创新的前提和基础，创新是守正的路径和发展' },
          { key: 'B', text: '守正与创新完全对立' },
          { key: 'C', text: '创新可以不受任何原则约束' },
          { key: 'D', text: '守正就是拒绝一切变化' }
        ],
        answer: 'A',
        explanation: '守正与创新辩证统一：守正是创新的方向、前提和基础，创新是守正的实现路径与时代发展。'
      },
      {
        id: 'ee_s13',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 1~15',
        stem: '13. 大数据的“4V”特征通常不包括（ ）。',
        options: [
          { key: 'A', text: '数据量大' },
          { key: 'B', text: '数据类型繁多' },
          { key: 'C', text: '处理速度快' },
          { key: 'D', text: '价值密度必然很高' }
        ],
        answer: 'D',
        explanation: '大数据“4V”特征为数据量大（Volume）、类型繁多（Variety）、处理速度快（Velocity）和价值密度低（Value），而非价值密度必然很高。'
      },
      {
        id: 'ee_s14',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 1~15',
        stem: '14. 数字身份的特点通常概括为多样性、动态性、可匿名和（ ）。',
        options: [
          { key: 'A', text: '超域性' },
          { key: 'B', text: '唯一性' },
          { key: 'C', text: '封闭性' },
          { key: 'D', text: '不可追溯性' }
        ],
        answer: 'A',
        explanation: '数字身份跨越地理与物理边界，具有多样性、动态性、可匿名和超域性等特点。'
      },
      {
        id: 'ee_s15',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 1~15',
        stem: '15. “一带一路”工程跨文化实践的价值原则包括义利相兼、和而不同、务实有为和（ ）。',
        options: [
          { key: 'A', text: '诚朴尽责' },
          { key: 'B', text: '利润至上' },
          { key: 'C', text: '文化同化' },
          { key: 'D', text: '技术垄断' }
        ],
        answer: 'A',
        explanation: '“一带一路”工程跨文化实践强调义利相兼、和而不同、务实有为、诚朴尽责的价值原则。'
      },
      {
        id: 'ee_s16',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 16~30',
        stem: '16. 根据教材，科学、技术、工程三者的基本区别是（ ）。',
        options: [
          { key: 'A', text: '科学在于造物，技术在于发现，工程在于发明' },
          { key: 'B', text: '科学在于发现，技术在于发明，工程在于造物' },
          { key: 'C', text: '科学在于发明，技术在于造物，工程在于发现' },
          { key: 'D', text: '三者没有区别，都是知识应用' }
        ],
        answer: 'B',
        explanation: '科学以探索自然规律“发现”为核心，技术以方法与手段“发明”为核心，工程以集成各类要素实际“造物”为核心。'
      },
      {
        id: 'ee_s17',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 16~30',
        stem: '17. 工程本质上是一种（ ）。',
        options: [
          { key: 'A', text: '纯粹科学发现活动' },
          { key: 'B', text: '通过创建人造物而赋能个人、促进社会福祉的社会实践活动' },
          { key: 'C', text: '单纯技术发明活动' },
          { key: 'D', text: '只追求经济利润的商业活动' }
        ],
        answer: 'B',
        explanation: '工程不仅是技术实施，本质上是通过创建人造物赋能个人、增进社会福祉的综合性社会实践活动。'
      },
      {
        id: 'ee_s18',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 16~30',
        stem: '18. 下列不属于工程伦理作用的是（ ）。',
        options: [
          { key: 'A', text: '禁止性' },
          { key: 'B', text: '预防性' },
          { key: 'C', text: '激励性' },
          { key: 'D', text: '强制性' }
        ],
        answer: 'D',
        explanation: '工程伦理的作用主要包括禁止性（守住底线）、预防性（防患未然）和激励性（追求卓越），而“强制性”主要是法律的特征。'
      },
      {
        id: 'ee_s19',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 16~30',
        stem: '19. 关于“伦理”与“道德”的区别，正确的是（ ）。',
        options: [
          { key: 'A', text: '二者完全同义，可以任意替换' },
          { key: 'B', text: '伦理多用于公共职业语境，具有外在规范特征；道德多用于私人生活领域，具有内在品格特征' },
          { key: 'C', text: '道德只存在于公共生活，伦理只存在于私人生活' },
          { key: 'D', text: '伦理只研究事实，不研究价值' }
        ],
        answer: 'B',
        explanation: '伦理侧重公共与职业关系中的外在规范和制度要求，道德侧重个体在私人生活中的内在品格与自觉修养。'
      },
      {
        id: 'ee_s20',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 16~30',
        stem: '20. 以行为结果判断道德正当性，强调最大多数人的最大幸福的伦理立场是（ ）。',
        options: [
          { key: 'A', text: '效用论' },
          { key: 'B', text: '义务论' },
          { key: 'C', text: '契约论' },
          { key: 'D', text: '美德论' }
        ],
        answer: 'A',
        explanation: '效用论（功利主义）以行为后果的净收益来评判道德正当性，核心原则是“最大多数人的最大幸福”。'
      },
      {
        id: 'ee_s21',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 16~30',
        stem: '21. “人是目的而不是手段”主要体现（ ）。',
        options: [
          { key: 'A', text: '效用论' },
          { key: 'B', text: '义务论' },
          { key: 'C', text: '契约论' },
          { key: 'D', text: '美德论' }
        ],
        answer: 'B',
        explanation: '康德义务论提出“人是目的，而不仅仅是手段”，强调尊重人的尊严与普遍道德义务，不以结果好坏替代动机和原则。'
      },
      {
        id: 'ee_s22',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 16~30',
        stem: '22. 工程规范体系通常包括命令性规范、授权性规范和（ ）。',
        options: [
          { key: 'A', text: '禁止性规范' },
          { key: 'B', text: '推荐性规范' },
          { key: 'C', text: '企业性规范' },
          { key: 'D', text: '市场性规范' }
        ],
        answer: 'A',
        explanation: '按行为模式划分，工程规范体系通常包含命令性规范（必须做）、禁止性规范（不得做）和授权性规范（可以做）。'
      },
      {
        id: 'ee_s23',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 16~30',
        stem: '23. 我国强制性国家标准的代号是（ ）。',
        options: [
          { key: 'A', text: 'GB/T' },
          { key: 'B', text: 'GB' },
          { key: 'C', text: 'Q' },
          { key: 'D', text: 'T' }
        ],
        answer: 'B',
        explanation: '我国强制性国家标准代号为 GB，推荐性国家标准代号为 GB/T，企业标准代号为 Q。'
      },
      {
        id: 'ee_s24',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 16~30',
        stem: '24. 工程师具有遵守职业标准操作程序和履行基本义务的责任，属于责任境界中的（ ）。',
        options: [
          { key: 'A', text: '底线责任' },
          { key: 'B', text: '合理关照' },
          { key: 'C', text: '善举' },
          { key: 'D', text: '社会责任' }
        ],
        answer: 'A',
        explanation: '遵守职业标准操作程序、履行最基本职业义务是工程师必须守住的“底线责任”。'
      },
      {
        id: 'ee_s25',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 16~30',
        stem: '25. 风险通常由风险因素、风险事件和（ ）三个要素构成。',
        options: [
          { key: 'A', text: '风险收益' },
          { key: 'B', text: '风险损失' },
          { key: 'C', text: '风险沟通' },
          { key: 'D', text: '风险文化' }
        ],
        answer: 'B',
        explanation: '风险由风险因素（诱因）、风险事件（事故发生）和风险损失（不良后果）三要素构成。'
      },
      {
        id: 'ee_s26',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 16~30',
        stem: '26. 下列不属于风险评估过程四环节的是（ ）。',
        options: [
          { key: 'A', text: '排放评估' },
          { key: 'B', text: '暴露评估' },
          { key: 'C', text: '结果评估' },
          { key: 'D', text: '风险沟通' }
        ],
        answer: 'D',
        explanation: '风险评估四环节通常包括排放评估、暴露评估、结果评估与风险估测/表征，“风险沟通”属于风险治理与交流环节。'
      },
      {
        id: 'ee_s27',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 16~30',
        stem: '27. 可持续发展通常被定义为（ ）。',
        options: [
          { key: 'A', text: '只满足当代人的需要' },
          { key: 'B', text: '既满足当代人的需要，又不损害后代人满足其需要能力的发展' },
          { key: 'C', text: '只保护自然环境，不发展经济' },
          { key: 'D', text: '追求短期经济增长最大化' }
        ],
        answer: 'B',
        explanation: '《我们共同的未来》给出了可持续发展的经典定义：既满足当代人的需要，又不对后代人满足其需要的能力构成危害的发展。'
      },
      {
        id: 'ee_s28',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 16~30',
        stem: '28. 循环经济“三R原则”不包括（ ）。',
        options: [
          { key: 'A', text: '减量化' },
          { key: 'B', text: '再利用' },
          { key: 'C', text: '再循环' },
          { key: 'D', text: '替代化' }
        ],
        answer: 'D',
        explanation: '循环经济“3R 原则”指减量化（Reduce）、再利用（Reuse）和再循环（Recycle），不包含“替代化”。'
      },
      {
        id: 'ee_s29',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 16~30',
        stem: '29. 工程伦理作为公共议题兴起的重要标志之一是（ ）。',
        options: [
          { key: 'A', text: '18 世纪蒸汽机发明' },
          { key: 'B', text: '20 世纪 70 年代以来世界范围内工程伦理的兴起' },
          { key: 'C', text: '19 世纪蒸汽机车发明' },
          { key: 'D', text: '20 世纪初流水线生产' }
        ],
        answer: 'B',
        explanation: '20 世纪 70 年代以来，随着大型工程事故频发和公众安全环保意识提升，工程伦理在世界范围内作为重要公共议题迅速兴起。'
      },
      {
        id: 'ee_s30',
        type: 'single',
        chapter: '一、单项选择题',
        section: '单选题 16~30',
        stem: '30. 新时代中国工程精神的内核是（ ）。',
        options: [
          { key: 'A', text: '以无我之心，创强国之业' },
          { key: 'B', text: '以利润为中心，追求最大收益' },
          { key: 'C', text: '以技术为唯一标准' },
          { key: 'D', text: '以个人荣誉为最高目标' }
        ],
        answer: 'A',
        explanation: '新时代中国工程精神突出家国情怀与使命担当，其精神内核是“以无我之心，创强国之业”。'
      },

      /* ==================== 二、多项选择题（10 题） ==================== */
      {
        id: 'ee_m01',
        type: 'multiple',
        chapter: '二、多项选择题',
        section: '多选题 1~10',
        stem: '1. 工程师能力标准从工程伦理角度看具有的特征包括（ ）。',
        options: [
          { key: 'A', text: '突出工程实践性与综合性' },
          { key: 'B', text: '包含职业道德要求' },
          { key: 'C', text: '强调通用技能或可迁移能力' },
          { key: 'D', text: '只强调数学计算能力' }
        ],
        answer: ['A', 'B', 'C'],
        explanation: '现代工程师能力标准强调实践综合能力、职业道德规范和通用可迁移技能，绝不局限于单一数学计算能力。'
      },
      {
        id: 'ee_m02',
        type: 'multiple',
        chapter: '二、多项选择题',
        section: '多选题 1~10',
        stem: '2. 工作场所中工程师可能遇到的伦理问题包括（ ）。',
        options: [
          { key: 'A', text: '利益冲突' },
          { key: 'B', text: '角色冲突' },
          { key: 'C', text: '不服从组织行为与举报' },
          { key: 'D', text: '工程标准编号问题' }
        ],
        answer: ['A', 'B', 'C'],
        explanation: '利益冲突、职业与雇员角色冲突、面对不当指令时的不服从与举报均是工作场所典型伦理问题；标准编号属于纯技术文档管理问题。'
      },
      {
        id: 'ee_m03',
        type: 'multiple',
        chapter: '二、多项选择题',
        section: '多选题 1~10',
        stem: '3. “好的创新”应满足（ ）。',
        options: [
          { key: 'A', text: '创新目标善' },
          { key: 'B', text: '创新过程善' },
          { key: 'C', text: '创新结果善' },
          { key: 'D', text: '将公众的安全、健康和福祉放在首位' }
        ],
        answer: ['A', 'B', 'C', 'D'],
        explanation: '负责任的“好的创新”要求目标、过程、结果全链条向善，并始终将公众的安全、健康和福祉置于首位。'
      },
      {
        id: 'ee_m04',
        type: 'multiple',
        chapter: '二、多项选择题',
        section: '多选题 1~10',
        stem: '4. 大数据伦理的主要问题包括（ ）。',
        options: [
          { key: 'A', text: '隐私权问题' },
          { key: 'B', text: '数字身份问题' },
          { key: 'C', text: '数据垄断问题' },
          { key: 'D', text: '数据安全问题' }
        ],
        answer: ['A', 'B', 'C', 'D'],
        explanation: '大数据伦理核心议题涵盖个人隐私权保护、数字身份认同与追踪、平台数据垄断以及数据泄露与安全问题。'
      },
      {
        id: 'ee_m05',
        type: 'multiple',
        chapter: '二、多项选择题',
        section: '多选题 1~10',
        stem: '5. “一带一路”工程实践可能面临的风险包括（ ）。',
        options: [
          { key: 'A', text: '政治风险' },
          { key: 'B', text: '经济风险' },
          { key: 'C', text: '法律风险' },
          { key: 'D', text: '社会、人文和自然风险' }
        ],
        answer: ['A', 'B', 'C', 'D'],
        explanation: '跨国工程实践需统筹防控政治、经济、法律以及社会、人文宗教与生态环境等多维风险。'
      },
      {
        id: 'ee_m06',
        type: 'multiple',
        chapter: '二、多项选择题',
        section: '多选题 1~10',
        stem: '6. 工程的特征包括（ ）。',
        options: [
          { key: 'A', text: '建构性和实践性' },
          { key: 'B', text: '集成性和创造性' },
          { key: 'C', text: '科学性和经验性' },
          { key: 'D', text: '复杂性和系统性' },
          { key: 'E', text: '社会性和公众性' },
          { key: 'F', text: '效益性和风险性' }
        ],
        answer: ['A', 'B', 'C', 'D', 'E', 'F'],
        explanation: '工程的六大基本特征：建构性与实践性、集成性与创造性、科学性与经验性、复杂性与系统性、社会性与公众性、效益性与风险性（全选 A~F）。'
      },
      {
        id: 'ee_m07',
        type: 'multiple',
        chapter: '二、多项选择题',
        section: '多选题 1~10',
        stem: '7. 义务论的特点包括（ ）。',
        options: [
          { key: 'A', text: '强调动机和义务' },
          { key: 'B', text: '强调行为是否符合伦理原则和规范' },
          { key: 'C', text: '强调“人是目的而不是手段”' },
          { key: 'D', text: '以最大幸福为唯一标准' }
        ],
        answer: ['A', 'B', 'C'],
        explanation: '义务论注重行为动机、普遍伦理原则以及把人当目的；“以最大幸福为唯一标准”属于效用论（功利主义）。'
      },
      {
        id: 'ee_m08',
        type: 'multiple',
        chapter: '二、多项选择题',
        section: '多选题 1~10',
        stem: '8. 哈里斯等区分的责任类型包括（ ）。',
        options: [
          { key: 'A', text: '义务—责任' },
          { key: 'B', text: '过失—责任' },
          { key: 'C', text: '角色—责任' },
          { key: 'D', text: '市场—责任' }
        ],
        answer: ['A', 'B', 'C'],
        explanation: '哈里斯等学者将工程师责任划分为义务—责任、过失—责任和角色—责任三种类型。'
      },
      {
        id: 'ee_m09',
        type: 'multiple',
        chapter: '二、多项选择题',
        section: '多选题 1~10',
        stem: '9. 工程风险评估的不同视角主要包括（ ）。',
        options: [
          { key: 'A', text: '专家视角' },
          { key: 'B', text: '公众视角' },
          { key: 'C', text: '政府监管视角' },
          { key: 'D', text: '娱乐媒体视角' }
        ],
        answer: ['A', 'B', 'C'],
        explanation: '工程风险评估主要结合专家（技术量化）、公众（主观感知与公平）和政府监管（公共治理与合规）三大视角。'
      },
      {
        id: 'ee_m10',
        type: 'multiple',
        chapter: '二、多项选择题',
        section: '多选题 1~10',
        stem: '10. 我国风险防范的重要实践和原则包括（ ）。',
        options: [
          { key: 'A', text: '本质安全' },
          { key: 'B', text: '“三同时”' },
          { key: 'C', text: '“四不伤害”' },
          { key: 'D', text: '“四不放过”' }
        ],
        answer: ['A', 'B', 'C', 'D'],
        explanation: '本质安全、安全设施“三同时”、生产“四不伤害”及事故调查“四不放过”均为我国工程风险防范的核心原则与重要实践。'
      },

      /* ==================== 三、判断题（20 题） ==================== */
      {
        id: 'ee_j01',
        type: 'judge',
        chapter: '三、判断题',
        section: '判断题 1~20',
        stem: '1. 工程就是科学技术的简单应用。',
        answer: false,
        explanation: '错误。工程不仅涉及科学技术，还高度集成经济、管理、社会、环境、法律和伦理等多维因素，并非科学技术的简单套用。'
      },
      {
        id: 'ee_j02',
        type: 'judge',
        chapter: '三、判断题',
        section: '判断题 1~20',
        stem: '2. 伦理与道德完全同义，在任何语境下都可以不加区分地使用。',
        answer: false,
        explanation: '错误。伦理偏重公共与职业领域的外在规范，道德偏重私人生活领域的内在品格，二者既有联系又有侧重区别。'
      },
      {
        id: 'ee_j03',
        type: 'judge',
        chapter: '三、判断题',
        section: '判断题 1~20',
        stem: '3. 工程伦理只研究工程师个人道德，不研究工程实践本身。',
        answer: false,
        explanation: '错误。工程伦理既关注工程师职业道德，也重点研究工程决策、设计、建造与运行全过程中的人—物—环境与社会伦理问题。'
      },
      {
        id: 'ee_j04',
        type: 'judge',
        chapter: '三、判断题',
        section: '判断题 1~20',
        stem: '4. 强制性标准必须执行。',
        answer: true,
        explanation: '正确。强制性标准关乎人身健康、生命财产安全与生态环境底线，依法必须严格执行。'
      },
      {
        id: 'ee_j05',
        type: 'judge',
        chapter: '三、判断题',
        section: '判断题 1~20',
        stem: '5. 推荐性标准一经合同采用，就成为各方必须共同遵守的技术依据，具有法律上的约束性。',
        answer: true,
        explanation: '正确。推荐性标准虽鼓励自愿采用，但一旦写入合同约定，便对合同各方产生法律约束力。'
      },
      {
        id: 'ee_j06',
        type: 'judge',
        chapter: '三、判断题',
        section: '判断题 1~20',
        stem: '6. 风险就是危险事件必然发生。',
        answer: false,
        explanation: '错误。风险本质上具有不确定性，衡量的是不良事件发生的概率及其潜在损失的组合，并非“必然发生”。'
      },
      {
        id: 'ee_j07',
        type: 'judge',
        chapter: '三、判断题',
        section: '判断题 1~20',
        stem: '7. 风险的可接受性与知情同意、收益补偿和公平分配有关。',
        answer: true,
        explanation: '正确。公众是否接受某项工程风险，与是否充分知情同意、收益补偿是否合理及风险收益分配是否公平密切相关。'
      },
      {
        id: 'ee_j08',
        type: 'judge',
        chapter: '三、判断题',
        section: '判断题 1~20',
        stem: '8. 可持续发展只追求经济增长，不必考虑资源和环境。',
        answer: false,
        explanation: '错误。可持续发展强调经济、社会与资源环境的协调共进，不能以透支生态和后代利益换取短期增长。'
      },
      {
        id: 'ee_j09',
        type: 'judge',
        chapter: '三、判断题',
        section: '判断题 1~20',
        stem: '9. 工匠精神与工程精神毫无关系。',
        answer: false,
        explanation: '错误。工匠精神追求精益求精、专注敬业，是工程精神的重要文化根基与内在组成部分。'
      },
      {
        id: 'ee_j10',
        type: 'judge',
        chapter: '三、判断题',
        section: '判断题 1~20',
        stem: '10. 职业伦理章程是职业自治的表现形式之一。',
        answer: true,
        explanation: '正确。工程行业协会制定并推行职业伦理章程，是工程职业群体自我约束与职业自治的重要体现。'
      },
      {
        id: 'ee_j11',
        type: 'judge',
        chapter: '三、判断题',
        section: '判断题 1~20',
        stem: '11. 工程伦理追求“好的工程”，工程师道德追求做“好的工程师”。',
        answer: true,
        explanation: '正确。工程伦理着眼于造就造福社会的“好的工程”，工程师道德着眼于涵养品格、做尽责担当的“好的工程师”。'
      },
      {
        id: 'ee_j12',
        type: 'judge',
        chapter: '三、判断题',
        section: '判断题 1~20',
        stem: '12. 自治或自主的核心是自我决定，包含自我约束、自我管理与自我发展。',
        answer: true,
        explanation: '正确。职业自治/自主既强调独立判断与自我决定，也包含严格的自我约束、自我管理与持续发展。'
      },
      {
        id: 'ee_j13',
        type: 'judge',
        chapter: '三、判断题',
        section: '判断题 1~20',
        stem: '13. 义务论只看行为后果，不考虑动机。',
        answer: false,
        explanation: '错误。只看行为后果的是效用论（后果论）；义务论恰恰强调行为本身的动机、义务与道德准则。'
      },
      {
        id: 'ee_j14',
        type: 'judge',
        chapter: '三、判断题',
        section: '判断题 1~20',
        stem: '14. 工程可以做到绝对零风险。',
        answer: false,
        explanation: '错误。受认知局限、复杂系统耦合与环境不确定性影响，工程不可能实现绝对零风险，只能将风险控制在可接受范围内。'
      },
      {
        id: 'ee_j15',
        type: 'judge',
        chapter: '三、判断题',
        section: '判断题 1~20',
        stem: '15. 社会稳定风险治理本质上涉及社会公平问题。',
        answer: true,
        explanation: '正确。重大工程引发的社会稳定风险往往源于利益诉求失衡、程序不公或风险补偿不足，本质涉及社会公平。'
      },
      {
        id: 'ee_j16',
        type: 'judge',
        chapter: '三、判断题',
        section: '判断题 1~20',
        stem: '16. 工程师能力只指专业技术能力，不包括伦理和通用技能。',
        answer: false,
        explanation: '错误。合格工程师除专业技术能力外，还必须具备伦理判断力、沟通协作、终身学习等通用能力。'
      },
      {
        id: 'ee_j17',
        type: 'judge',
        chapter: '三、判断题',
        section: '判断题 1~20',
        stem: '17. 外部举报通常揭示组织不希望向公众或监管机构披露的信息，并通过未经批准的渠道进行。',
        answer: true,
        explanation: '正确。当内部渠道失效且面临重大公共安全威胁时，工程师通过组织外部渠道向监管机构或公众披露重大隐患即为外部举报。'
      },
      {
        id: 'ee_j18',
        type: 'judge',
        chapter: '三、判断题',
        section: '判断题 1~20',
        stem: '18. 自主创新包括原始创新、集成创新和引进、消化、吸收、再创新。',
        answer: true,
        explanation: '正确。自主创新包含原始创新、集成创新以及引进消化吸收再创新三种基本形式。'
      },
      {
        id: 'ee_j19',
        type: 'judge',
        chapter: '三、判断题',
        section: '判断题 1~20',
        stem: '19. 数字身份可追溯不会带来隐私和知情同意问题。',
        answer: false,
        explanation: '错误。数字身份的可追溯性在方便监管与追责的同时，极易引发个人隐私暴露、过度监控和未经知情同意的数据画像等伦理风险。'
      },
      {
        id: 'ee_j20',
        type: 'judge',
        chapter: '三、判断题',
        section: '判断题 1~20',
        stem: '20. “一带一路”工程实践只需遵守我国法律，不必遵守东道国法律法规。',
        answer: false,
        explanation: '错误。跨国工程实践必须同时遵守我国相关规定、国际通行准则以及东道国的法律法规与文化习俗。'
      }
    ]
  };

  global.QUIZ_IMPORTED_BANKS = global.QUIZ_IMPORTED_BANKS || [];
  global.QUIZ_IMPORTED_BANKS.push(bank);
})(window);
