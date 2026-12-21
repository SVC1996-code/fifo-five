# 六盘棋，换你来下

这六盘都从黑棋开始，双方各留六枚。和[残局挑战](https://fifo-five.publicode64.chatgpt.site/#puzzle/both-ends)不同，这里连白棋也由你走，没有步数要求。想试另一条路，点「悔棋」就能退回一手。

点题目里的链接就能摆好棋。要是浏览器里还有一盘想留的练习棋，点「先导出当前棋谱」，再试走。也可以在[练习模式](https://fifo-five.publicode64.chatgpt.site/#practice)的「棋谱」里找到全部六盘。

## 第五枚

[打开这盘棋](https://fifo-five.publicode64.chatgpt.site/?example=false-five)，看第三行。右边空着，左边有裂纹。补上第五枚，棋局会结束吗？

<details>
<summary>看落子前后的变化</summary>

| 准备落在第五列 | 轮到白棋 |
| --- | --- |
| ![第三行第一列的黑棋带着裂纹，右边准备落下新棋](images/expiry.png) | ![黑棋从第二列排到第五列，第一列已经空了](images/expiry-after.png) |

第一列的黑棋最早落下。这一步，右边多了一枚，左边少了一枚，还是四连。

让白棋走到别处，再把黑棋接到第 6 列。你会看到第 2 列又空了。要想连五，得想办法让下一枚消失的棋落在这条线之外。

</details>

## 两头空

[打开这盘棋](https://fifo-five.publicode64.chatgpt.site/?example=expiring-threat)。第六列里，黑棋从第 2 行一直排到第 5 行。往上接一次，悔棋，再往下接一次。哪一次能保住四连？

<details>
<summary>比较两个落点</summary>

两次消失的都是第 2 行的黑棋。

- 往上接，新棋落在第 1 行，中间隔了一个空点，下面只剩三枚挨在一起。
- 往下接，新棋落在第 6 行，从第 3 行数到第 6 行，仍有四枚相连。

两头都空着，黑棋却没有一头能直接赢。下次看到对手四连，可以先找找他的「1」，再决定要不要堵。

</details>

## 守不住的缺口

[打开这盘棋](https://fifo-five.publicode64.chatgpt.site/?example=expiry-lock)，从上往下读第四列。白、白、白、黑、白。那枚黑棋正好挡在中间，能再守一回合吗？

<details>
<summary>试试白棋怎么接</summary>

黑棋下在任何空位，第 4 行第 4 列都会空出来。黑棋也不能直接下回原处，因为落子前，这里还有棋。

轮到白棋，补进刚空出来的位置。白棋消失的是第 3 行第 3 列那枚，第四列从上到下正好连五。这盘有 24 个空位，黑棋先下哪一个都挡不住。

</details>

## 唯一的防守

[打开这盘棋](https://fifo-five.publicode64.chatgpt.site/?example=unique-defense)。白棋从最上面一行斜着排了四枚，这次黑棋还来得及。你能找到唯一能守住下一手的落点吗？

<details>
<summary>看落点</summary>

下在**第 5 行第 6 列**。从第 1 行第 2 列往右下走，四枚白棋正好指向这里。另一头已经到了棋盘边缘。

白棋只有四枚，下一手还没有旧棋要消失。这个点一旦让出去，白棋马上就能赢。先守住，再想自己的进攻。

</details>

## 换个顺序 · 甲与乙

把两张图放在一起。每一枚黑棋和白棋的位置都一样，轮到的也都是黑棋。只有两枚白棋对调了编号。

**哪一盘能保证在黑棋第二次落子时取胜？** 你走一步，白棋应一步，你再走一步。白棋怎么应都要能赢，才算找到了。

| [试走甲局](https://fifo-five.publicode64.chatgpt.site/?example=age-a) | [试走乙局](https://fifo-five.publicode64.chatgpt.site/?example=age-b) |
| --- | --- |
| [![甲局，第三行第三列是白棋一号，右下角是白棋二号](images/age-a.png)](https://fifo-five.publicode64.chatgpt.site/?example=age-a) | [![乙局，第三行第三列是白棋二号，右下角是白棋一号](images/age-b.png)](https://fifo-five.publicode64.chatgpt.site/?example=age-b) |

<details>
<summary>提示一下，我想自己试</summary>

两盘都这样走。黑棋放在第 1 行第 2 列，等左上角空出来，把白棋下在左上角。现在看看两盘的第 3 行第 3 列，哪盘已经能下了？

</details>

<details>
<summary>揭晓答案</summary>

**选甲局。更有意思的是，第一步随便挑个空位都行。**

甲局挡在第三行正中间的是白棋「1」。只要白棋落子，它就会消失。黑棋下一手补进第 3 行第 3 列，五枚就连上了。黑棋自己先后消失的两枚都在第一行，第三行的四枚一直都在。

乙局先消失的是右下角那枚白棋。挡在中间的白棋「2」还会多留一轮，黑棋只能再想别的办法。

我们试遍了两盘各自的 24 个空位和白棋接下来的每一种走法。甲局有 24 种开头能保证两步取胜，乙局一种也没有。至于乙局多下几步会怎样，留给你接着试。

</details>

<details>
<summary>把棋谱带到自己的棋盘上</summary>

点下面的棋名，下载对应的棋谱文件。进入练习，先选「同机双人」，再点「棋谱」里的「导入棋谱」，就能自己走两边的棋。

[第五枚](records/false-five.json)　·　[两头空](records/expiring-threat.json)　·　[守不住的缺口](records/expiry-lock.json)　·　[唯一的防守](records/unique-defense.json)　·　[甲局](records/age-a.json)　·　[乙局](records/age-b.json)

</details>

---

[自己开一局](https://fifo-five.publicode64.chatgpt.site/#practice)　·　[多留一枚，会更容易赢吗？](../experiments/README.md)　·　[回到游戏介绍](../README.md)
