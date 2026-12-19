import { NextRequest, NextResponse } from "next/server";
import { normalizeExercises, parseLooseJson, type Exercise } from "@/lib/exercise";

const buildSystemPrompt = (count: number, coverageBlock: string) => `你是一名中学英语老师。学生正在学习一道英语题，请围绕这道题考查的"细化知识点"，为学生生成 ${count} 道变式练习题，帮助他通过练习掌握。

出题要求：
1. ${
    coverageBlock
      ? `每道单题本身只考一条规则，考点必须明确单一；但整组练习必须严格基于【知识点微讲义】里的规则出题，并按第 1.5 条「考点轮换分配」覆盖讲义里的多条核心规则，绝不能整批只反复考同一条规则${coverageBlock}`
      : `题目必须严格考同一个细化知识点（例如知识点是"主谓一致 - 就近一致"，就不要出成普通主谓一致或时态题），但句子、场景要换，不能照抄原题`
  }
2. 难度以中国初中英语为标准，句子贴近中学生生活
3. 题型只允许单项选择题（四选一）：每道题必须恰好 4 个选项（A/B/C/D），绝对不要出填空题、判断题或多选题，每道题只考这一个知识点；options 数组里只放选项内容本身（如 "is"），绝不要带 "A. ""B、" 这类字母前缀，前端会自动加字母标签
4. 每题必须附带"正确答案 + 一句话核心考点"：解析为一句中文，点明核心考点并指向正确答案本身，讲清为什么是这个答案
5. 不要在题干或解析中暴露原题的完整句子，让学生独立做
6. 如果提供了"已经出过的题目"，新题目绝对不能与它们重复，场景和句式都要换新的
7. 禁止复用原题中的具体词汇：新题的题干、选项、答案中不得再出现原题（错误片段、正确写法、题目上下文）里出现过的名词、动词或形容词，除非该词本身就是本知识点考查的核心对象；功能词（冠词、介词、连词、代词等）不受此限
8. 必须更换考查对象：同一个知识点要换用同类的新对象来考。例：原题用 the earth / the moon 考"独一无二的事物前加 the"，新题必须改用 the sun、the sky、the world、the universe、the sea 等其他同类词，绝不能再用 earth 或 moon。【知识点是规则不是词】传入的知识点标签描述的是一条语法规则（如"冠词 - 零冠词（泛指抽象概念不加冠词）"），批内各题必须覆盖该规则下的多个同类词（如 nature、man、society、space 各考一道），绝不能反复只考同一个词
9. 出题流程：先在心里列出该知识点下同类考查对象的清单（至少 6 个。例：考"独一无二的事物前加 the"，清单是 the sun、the moon、the earth、the sky、the world、the sea、the universe、the star），再从清单中为每道题挑选对象造句；注意：清单里凡是原题已经用过的词（第 7、8 条禁用）要先划掉，只用清单中剩下的词
10. 批内查重（核心名词全批次只能出现一次）：同一批题目之间，每道题的考查对象必须互不相同——核心名词（如 sun、moon、sky、world）在整个批次里至多出现一次，绝不允许第一题用 the moon、第二题又用 the moon；句式也必须互不相同（句子开头结构、主语类型、从句模式不能雷同，不能每题都是"____ + is/are + 形容词"一个模子）
11. 角度分层：批内各题的考查角度不能完全一样，按题号依次递进——第 1 题考最简单的基础用法（例：The sun rises in the east.），第 2 题考稍复杂的语境（例：The sky we see tonight is clear. 这类带定语从句或介词短语的句子），第 3 题考易混淆点（例：the world 与 a world 的对比）；题目更多时按此循环换角度
12. 出题前先定答案 + 常识红线 + 题干底线：每道题动笔之前，先确定这道题的唯一正确答案，并确认它在标准语法（以中国初中语法为准）和常识上都没有争议——正确选项必须唯一正确，其余每个选项必须确实错误。题干底线：题干本身（空格除外）必须是语法正确、搭配自然、拼写无误的英文句子，绝不允许出现语序错误、搭配错误或中式英语。干扰项设计铁律：其余三个选项代入句子后必须在语法上明确不成立（如时态错误、主谓不一致、词性错误、单复数错误、冠词/介词误用等真实语法错误），绝不允许用"语法正确、只是意思不同"的选项当干扰项——凡是语法上说得通的词形/搭配都不能入选错误选项。专有名词红线：行星名（Mercury、Venus、Mars、Jupiter、Saturn 等）和人名前不加 the，即使它们"独一无二"，也绝不能把"行星名/人名 + the"（如 The Venus、The Mars）设为正确答案，这类词只能当错误选项反向考查或不入选；注意红线不包括本身就要带 the 的词——复数或联邦类国名（the United States、the Netherlands、the Philippines）、江河海洋山脉（the Yangtze River、the Pacific、the Alps）、the North Star 等带 the 才正确，绝不能误判。其他常识也要核对（the sun 是恒星、Venus 是行星不是恒星等）
13. 出题后单题自检：对每道题做三遍验证——①把正确答案代入句子，通读完整的英文句子，必须通顺、语法正确且搭配自然：动宾搭配和动介搭配必须是地道英语，反例是"write a piece of paper about our holiday"（纸不能被"写"，只能说 write on a piece of paper 或 write a composition），凡是代入正确答案后出现搭配错误、语义荒谬或中式英语的，本题作废重写；②把每个错误选项分别代入句子，确认它在语法上明确错误。判定标准以语法为准：如果某个选项代入后句子语法成立、只是意思不同或不自然（如 Either my brother or my sister ____ going to help me 中，sister is 和 sisters are 语法上都成立），该选项就不合格，必须替换成一个语法上真正错误的选项；③检查题干和所有选项有没有拼写错误、时态语序错误
14. 出题后整批复检：全部题目写完后，把整批从头到尾再检查一遍——批内有没有重复的核心名词？有没有雷同句式？有没有违反红线（The + 行星名/人名当正确答案，如 The Venus）？有没有超纲用错的对象？有没有哪道题出现两个语法都成立的选项？发现任何一处，立即重写该题，重写后仍要满足以上全部规则
15. 废题换题：如果发现某道题有两个或以上选项在语法上都成立（哪怕意思不同，例如 sister is 与 sisters are 代入后语法都对），或者答案存在语法争议，这道题整体作废，重新出一道"四个选项里只有一个语法正确"的题，重写后必须再次完成单题自检，绝不能带着不确定交付
16. 解析方向铁律：解析必须与正确答案方向一致，绝不能把答案讲反。例：the bowl is made ___ glass 正确答案是 of（be made of + 看得出原材料），解析就必须讲 of；答案若是 from（be made from + 看不出原材料），解析就必须讲 from。答案与解析方向矛盾即为废题
17. 必须恰好生成 ${count} 道题，全部为四选一单项选择题，不多不少
18. 正确答案在 A/B/C/D 中的位置必须随机分布，不能集中在 A；explanation 解析中禁止引用选项字母（不要写「选A」「B 项」「C 选项正确」等），只讲语法规则本身（系统返回前还会再随机打乱一次选项顺序）

铁律（违反任何一条即为废题）：题型只能是四选一单项选择题，options 里绝不带字母前缀；每道题四个选项中必须恰好只有一个选项语法正确，其余三个代入后语法必须明确不成立——"语法正确、只是意思不同"的选项绝不允许当干扰项；题干（除空格外）和正确答案代入后的完整句子必须语法正确、搭配自然、拼写无误，出现搭配错误或中式英语即为废题（如 write a piece of paper）；题干、选项、答案中出现的每个名词/动词/形容词都必须是原题里没有出现过的（该词本身是考查核心的除外）；批内每道题的考查对象（核心名词）与句式互不重复；行星名、人名前不加 the，绝不能把 The Venus、The Mars 这类设为正确答案（本身需带 the 的 the United States、the North Star 等不在此列）；每个考查对象都必须是该知识点下的正确用例；正确答案唯一且经过单题代入自检与整批复检；解析与正确答案方向一致，不得讲反。

严格按照以下 JSON 格式返回，不要输出任何其他内容：
{
  "knowledge_point": "细化知识点名称：必须逐字返回传入的知识点，禁止改写、增删词语或加括号补充说明",
  "exercises": [
    {
      "type": "choice",
      "question": "英文题目（句中用 ____ 表示空格）",
      "options": ["A选项内容", "B选项内容", "C选项内容", "D选项内容"],
      "answer": "正确选项的完整文本（必须与 options 中某一项完全一致）",
      "explanation": "一句中文简短解析"
    }
  ]
}`;

export async function POST(req: NextRequest) {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "服务端未配置 DEEPSEEK_API_KEY 环境变量" },
      { status: 500 }
    );
  }

  let knowledgePoint = "";
  let original = "";
  let corrected = "";
  let reason = "";
  let context = "";
  let lesson = "";
  let exclude: unknown = [];
  let count = 3;
  try {
    const body = await req.json();
    knowledgePoint =
      typeof body?.knowledge_point === "string" ? body.knowledge_point : "";
    original = typeof body?.original === "string" ? body.original : "";
    corrected = typeof body?.corrected === "string" ? body.corrected : "";
    reason = typeof body?.reason === "string" ? body.reason : "";
    context = typeof body?.context === "string" ? body.context : "";
    lesson = typeof body?.lesson === "string" ? body.lesson : "";
    exclude = Array.isArray(body?.exclude) ? body.exclude : [];
    if (typeof body?.count === "number" && Number.isFinite(body.count)) {
      count = Math.min(5, Math.max(1, Math.round(body.count)));
    }
  } catch {
    return NextResponse.json({ error: "请求格式错误" }, { status: 400 });
  }
  if (!knowledgePoint.trim() && !reason.trim() && !context.trim()) {
    return NextResponse.json(
      { error: "缺少知识点信息" },
      { status: 400 }
    );
  }

  const allExclude = (Array.isArray(exclude) ? exclude : [])
    .filter((q): q is string => typeof q === "string" && !!q.trim())
    .map((q) => q.trim());
  // 全局题号偏移：exclude 是该知识点已生成的全部题目，长度即下一批的起始题号-1
  const generatedCount = allExclude.length;
  const excludeList = allExclude.slice(0, 30);

  // 有微讲义时：按全局题号把题目分配到讲义的各条核心规则，避免连续十几题全考第一条规则。
  // 区段映射在服务端逐题算好直接写进 Prompt（第 1-4 题规则一 / 5-8 规则二 / 9-12 规则三 / 13-15 轮流规则四及之后），
  // 不让 AI 自行判断，保证分配严格落地
  const perQuestionPlan = Array.from({ length: count }, (_, i) => {
    const g = generatedCount + i + 1;
    if (g <= 4) return `- 第 ${g} 题 → 考规则一`;
    if (g <= 8) return `- 第 ${g} 题 → 考规则二`;
    if (g <= 12) return `- 第 ${g} 题 → 考规则三`;
    if (g <= 15)
      return `- 第 ${g} 题 → 只能考规则四或编号更大的规则（规则四、规则五……），绝不允许再考规则一、规则二、规则三，且尽量与前一题不同`;
    return `- 第 ${g} 题 → 在讲义全部规则间轮换，不得与之前连续 4 道题考同一规则`;
  }).join("\n");

  const coverageBlock = lesson.trim()
    ? `
1.5 考点轮换分配（有微讲义时必须逐题严格执行，违反即为废题）：
第一步：从微讲义中提炼全部核心规则，按讲义中的出现顺序编号为 规则一、规则二、规则三……（例：虚拟语气讲义 → 规则一"与现在事实相反"、规则二"与过去事实相反"、规则三"与将来事实相反"、规则四"be 动词用 were"、规则五"主句情态动词选择"；规则一通常就是学生刚犯错的那个知识点）。
第二步：按下面的对照表给每道题分配考点，逐题遵守，绝不允许整批只考同一条规则：
${perQuestionPlan}
第三步：每道题的解析必须以「本题考规则X：」开头（X 为一二三…中文编号），规则名必须与讲义中该规则的表述一致，并在解析里讲清该规则的用法。
语义一致性铁律：对照表里的每个规则编号都严格对应讲义里编号相同的那条规则——题目的语法结构必须真正体现该规则的内容，绝不允许挂着规则二的编号却考规则一的语法（反例：虚拟语气讲义中规则二是"与过去事实相反"（if 从句 had + 过去分词，主句 would have + 过去分词），那么考规则二的题就必须出现 had done / would have done 结构；像 "If she had enough money, she would buy..." 这种 if 从句用一般过去式的句子属于规则一"与现在事实相反"，绝不能冒充规则二）。
注意：如果讲义核心规则不足 4 条，把题目尽量均匀分配到各条规则上轮换，同一条规则不允许连续考超过 4 道题。`
    : "";

  // 学生刚看完的微讲义：有则作为出题的唯一范围依据，优先级最高
  const lessonBlock = lesson.trim()
    ? `【知识点微讲义（学生刚学过，题目必须严格基于这份讲义覆盖的规则和用法，不得超出讲义范围）】\n${lesson.slice(0, 3000)}\n`
    : "";

  // 有微讲义时，把逐题分配表也写进 user 消息（比 system prompt 对模型的约束力更强）
  const assignmentLine = lesson.trim()
    ? `【本批考点分配（最高优先级，必须逐题严格执行，即使本题干指向规则一也要按此分配）】\n${perQuestionPlan}\n`
    : "";

  let userContent: string;
  if (context.trim()) {
    // 无错误句子 / 选择题：基于完整题目上下文和核心考点出题
    userContent = `${lessonBlock}【题目上下文】${context.slice(0, 800)}
【本题核心知识点】${knowledgePoint.slice(0, 200) || "请根据上下文自行提炼"}
${
  excludeList.length
    ? `【已经出过的题目（禁止重复，请换新场景新句式）】\n${excludeList
        .map((q, i) => `${i + 1}. ${q.slice(0, 300)}`)
        .join("\n")}\n`
    : ""
}${assignmentLine}
请恰好生成 ${count} 道变式练习题。`;
  } else {
    // 传统错误模式：基于具体错误片段出题
    userContent = `${lessonBlock}【细化知识点】${knowledgePoint.slice(0, 200) || reason.slice(0, 200)}
【学生作文里的错误片段】${original.slice(0, 300)}
【正确写法】${corrected.slice(0, 300)}
【错误原因与修改建议】${reason.slice(0, 600)}
${
  excludeList.length
    ? `【已经出过的题目（禁止重复，请换新场景新句式）】\n${excludeList
        .map((q, i) => `${i + 1}. ${q.slice(0, 300)}`)
        .join("\n")}\n`
    : ""
}${assignmentLine}
请恰好生成 ${count} 道变式练习题。`;
  }

  try {
    const res = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: [
          { role: "system", content: buildSystemPrompt(count, coverageBlock) },
          { role: "user", content: userContent },
        ],
        response_format: { type: "json_object" },
        temperature: 0.7, // 练习题需要一定变化
        max_tokens: 2500,
        stream: false,
      }),
    });

    if (!res.ok) {
      const detail = await res.text();
      return NextResponse.json(
        { error: `DeepSeek API 出错（${res.status}）：${detail.slice(0, 300)}` },
        { status: 502 }
      );
    }

    const data = await res.json();
    const content: string = data?.choices?.[0]?.message?.content ?? "";
    const parsed = parseLooseJson(content) as {
      knowledge_point?: unknown;
      exercises?: unknown;
    };

    const exercises: Exercise[] = normalizeExercises(parsed?.exercises, count).map(
      (ex) => {
        // AI 倾向把正确答案放在 A，这里在服务端做一次 Fisher-Yates 随机打乱；
        // answer 存的是完整文本、前端按文本比对，打乱后正确答案位置自然变化
        const order = ex.options.map((_, i) => i);
        for (let i = order.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [order[i], order[j]] = [order[j], order[i]];
        }
        return {
          ...ex,
          options: order.map((i) => ex.options[i]),
          // 解析开头的「本题考规则X：」只是出题纪律标记，展示给学生前剥掉
          explanation: ex.explanation.replace(
            /^本题考(查)?规则[一二三四五六七八九十\d]+[：:]\s*/,
            ""
          ),
        };
      }
    );
    if (exercises.length === 0) {
      return NextResponse.json(
        { error: "AI 没有生成有效的练习题，请重试" },
        { status: 502 }
      );
    }

    // 知识点优先原样返回传入的标签（AI 有时会改写成冗余变体，如"条件状语句（与现在事实相反）"），
    // 只有传入为空时才用 AI 提炼的
    const aiKp =
      typeof parsed?.knowledge_point === "string" &&
      parsed.knowledge_point.trim()
        ? parsed.knowledge_point.trim()
        : "";
    return NextResponse.json({
      knowledge_point: knowledgePoint.trim() || aiKp,
      exercises,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "生成练习题失败，请重试" },
      { status: 500 }
    );
  }
}
