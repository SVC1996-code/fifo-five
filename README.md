# 寿命五子棋

**三十六个落点，最多只有十二枚棋。**

《寿命五子棋》保留了五子棋最熟悉的玩法，抢先连成五枚就赢。标准局里，黑白双方各自只能留六枚棋。**下第七枚时，自己最早下的那枚就会消失。**

有时，你刚要连成五枚，开头那枚却先走了。有时，对手堵得严严实实，下一步反倒会亲手给你让出一条路。

[打开网页版](https://fifo-five.publicode64.chatgpt.site/) · [练习一盘](https://fifo-five.publicode64.chatgpt.site/#practice) · [解残局](https://fifo-five.publicode64.chatgpt.site/#puzzle/both-ends) · [今日榜](https://fifo-five.publicode64.chatgpt.site/?open=ranks)

[![寿命五子棋首页，竹林棋盘是练习模式，山间楼阁是排位模式，右边的棋谱是残局挑战](docs/images/home.jpg)](https://fifo-five.publicode64.chatgpt.site/)

点首页的竹林棋盘，随时和电脑下一盘。想和朋友比比今天的成绩，就去山上的楼阁打排位。右边的卷轴里藏着十二道残局，只有几分钟也能解一道。

**手机和电脑打开网页就能玩，不用下载。** 练习、解残局、看榜都不用登录，参加排位时再用 Google 账号登录就好。

## 棋子能留多久？

标准局的棋盘有六行六列。黑棋先下，双方轮流在空的交叉点上放一枚棋。横着、竖着、斜着，先把至少五枚自己的棋连成一条直线就赢。

棋子的寿命按落子次数算，你想多久都没关系。放满六枚以后，每下一枚新棋，自己最早下的那枚就会消失。**等旧棋离开，再数连成了几枚。** 带裂纹的棋还占着原位，这一步不能直接下回去。

如果同一局面第三次出现，就算和棋。棋子的位置、双方各自落子的先后顺序和轮到谁走，这三样都要相同。

### 明明补了第五枚，为什么还没赢？

看第三行。四枚黑棋紧挨着，右边正好有个空位。试着把黑棋下在第 5 列，留意最左边那枚棋。

| 落子前，准备往右接 | 落子后，左边空了 |
| --- | --- |
| ![第三行的黑棋从第一列排到第四列，最左边的黑棋带着裂纹](docs/images/expiry.png) | ![第五列落下新黑棋，第一列的旧黑棋消失，第二列到第五列仍是四连](docs/images/expiry-after.png) |

新棋落下，黑棋「1」消失，原来的「2」成了新的「1」。整排棋像是往右挪了一格，数一数，还是四枚。左下角那枚白棋也有裂纹，它得等白棋落子时才会消失。

[亲手试试这一招](https://fifo-five.publicode64.chatgpt.site/?example=false-five)，或打开首页的「玩法说明」，点「试下这一手」。

## 练习模式

第一次进[练习模式](https://fifo-five.publicode64.chatgpt.site/#practice)，你执黑先下，电脑是正常难度。想轻松点就选「简单」，想多琢磨几步就选「困难」。电脑上看棋盘右边的「对局设置」，手机上往下滑就能找到。

[![标准局第八手，电脑刚下完带红点的白棋，右侧可选择玩法、先后手和电脑难度](docs/images/standard.png)](https://fifo-five.publicode64.chatgpt.site/#practice)

图里，白棋刚下在左边带红点的位置。现在轮到你了。两边都只下了四枚，所以黑棋「1」还能再留一会儿。没看清刚才那步，点「回放」从头看一遍。想换个走法，点「悔棋」就能再试。

| 玩法 | 棋盘 | 每人能留 | 怎么赢 |
| --- | --- | --- | --- |
| 迷你局 | 3 × 3 | 3 枚 | 连成 3 枚 |
| 标准局 | 6 × 6 | 6 枚 | 连成 5 枚 |
| 经典局 | 6 × 6 | 7 枚 | 连成 5 枚 |

朋友就在身边？把「人机对战」换成「同机双人」，两个人用同一块屏幕轮流下。迷你局只有九个点，适合先试一盘。换到经典局，原本快消失的棋能多撑一轮。想自己定棋盘大小、连几枚算赢，或让棋子一直留在盘上，可以打开「自定义规则」。

## 排位模式和今日榜

[参加每日排位](https://fifo-five.publicode64.chatgpt.site/?open=rank)，用 Google 账号登录，第一次来给自己取个棋名。你和朋友各自挑战电脑，完成一局就能在[今日排行榜](https://fifo-five.publicode64.chatgpt.site/?open=ranks)上看到成绩。榜上只显示棋名、名次、战绩和积分。

每天一共三局，都用标准局。第一局和第三局你执黑先下，第二局换电脑先下。开局前可以选难度，开局后不能换难度或悔棋。双方合计下到第 80 手还没人赢，就算和棋。

- 赢了正常难度得 **3 分**，赢了困难难度得 **4 分**。简单难度留在练习里。
- 和棋得 **1 分**。输了或认输得 **0 分**，已经拿到的分不会扣。
- 开局就用掉一次机会。中途有事，可以当天换台设备登录同一个账号，点「继续排位」接着下。

<p align="center">
  <a href="https://fifo-five.publicode64.chatgpt.site/?open=ranks"><img src="docs/images/ranking.png" width="445" alt="示例榜单，已选困难，今日已开零局，准备开始第一局"></a>
  <a href="https://fifo-five.publicode64.chatgpt.site/?open=ranks"><img src="docs/images/ranking-after.png" width="222" alt="手机上的示例榜单，一胜一负积三分，准备开始第三局"></a>
</p>

第一张图里已经选了「困难」，还没开局，三次机会都在。手机图里的棋手已经一胜一负，手里有 3 分。最后一局选困难，赢了就有 **7 分**，和棋是 4 分，输了仍有 3 分。

每天北京时间零点换榜，没下完的那局不加分。同分先看谁赢得多，再比谁赢棋用的总手数少。三项都一样就并列。

## 残局挑战

[从第一关开始](https://fifo-five.publicode64.chatgpt.site/#puzzle/both-ends)，每关都由你执黑，白棋会接招。题目里的「两步」只数你下的两枚。十二关分成三组，每组四关，可以直接选关，也可以反复重来。

- **入门**　找出能连五的缺口，也要留意哪一手必须先挡。试试[一子守关](https://fifo-five.publicode64.chatgpt.site/#puzzle/guard-the-pass)。
- **进阶**　学会等对手的旧棋消失，把看似堵死的路走通。下面就是第六关。
- **高手**　往后多算一步。在[雁过留痕](https://fifo-five.publicode64.chatgpt.site/#puzzle/geese)里，两枚白棋会先后让路，你得按顺序把空位接上。

### 第六关「借道而行」

第四列有三枚黑棋，中间还挡着一枚白棋。你只有两步，**第一枚下在哪儿，才能让第二枚正好连五？**

[![第六关借道而行，第三行第四列的白棋带着裂纹，黑棋有两步机会](docs/images/puzzle.jpg)](https://fifo-five.publicode64.chatgpt.site/#puzzle/borrowed-path)

[我来试试这两步](https://fifo-five.publicode64.chatgpt.site/#puzzle/borrowed-path)　卡住了先点「看提示」，想直接看位置再点「标出落点」。

<details>
<summary>想好了吗？展开看走法</summary>

第一步下在**第 5 行第 4 列**，就在黑棋「5」的正下方。消失的是左边的黑棋「1」，第四列的黑棋都还在。

白棋一落子，挡在中间的白棋「1」就会消失。第二步补在**第 3 行第 4 列**，从第一行往下数，正好五枚。

</details>

## 下次怎么接着玩？

练习棋局和残局进度保存在当前浏览器里。想把一盘练习棋带到另一台设备，在「棋谱」里选「导出棋谱」，到了新设备再导入。今天的网页排位跟着账号走，点自己的棋名还能回看当天的对局。

以前在[原试玩页](https://svc1996-code.github.io/fifo-five/)下过棋，回原网址就能接着练。那里也能解残局，点排位或排行榜会进入同一个网页版，大家看的是同一张榜。

---

**玩家指南**　[看图学下棋](docs/images/README.md)　·　[常见问题和计分](docs/RUNNING.md)　·　[六盘棋，换你来下](docs/RESEARCH.md)　·　[最近更新](docs/PROGRESS.md)

**更多资料**　[下载离线版](https://github.com/SVC1996-code/fifo-five/releases/latest)　·　[对局研究](experiments/README.md)　·　[隐私说明](https://fifo-five.publicode64.chatgpt.site/privacy.html)　·　[使用与授权](docs/USAGE.md)
