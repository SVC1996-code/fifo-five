# 六盘小棋，换你来下

每盘都轮到黑棋。点题目旁的「试走」就能打开摆好的棋盘，两边的棋都由你走。想换个办法，点「悔棋」就行。

这几盘都用标准局。每人留六枚，先下的先消失。看完一条线，记得再看一眼上面的数字。

## 第五枚

第三行的黑棋已经四连。右边正好空着，补上去能赢吗？

[试走「第五枚」](https://svc1996-code.github.io/fifo-five/?example=false-five)

<details>
<summary>看这一步发生了什么</summary>

| 黑棋准备落子 | 轮到白棋了 |
| --- | --- |
| ![黑棋准备下在第三行第五列](images/expiry.png) | ![最左边空了，第三行仍是四连](images/expiry-after.png) |

右边多了一枚，左边却少了一枚。最左边那颗黑棋是最早下的，刚好在这一步消失。现在从第 2 列数到第 5 列，还是四枚。

</details>

## 两头空

看最后一列。黑棋从第 2 行排到了第 5 行，两头都能下。往上接和往下接，有什么不同？

[试走「两头空」](https://svc1996-code.github.io/fifo-five/?example=expiring-threat)

<details>
<summary>看看两头的区别</summary>

第 2 行的黑棋马上就要消失。往上接，新棋和下面三枚之间会空出一格。往下接，四枚棋还挨着，只是整排往下移了一格。

两种走法都赢不了。下回看到对手有四连，也可以先看一眼他的第一枚在哪里，再决定要不要堵。

</details>

## 守不住的缺口

白棋占着第 4 列的第 1、2、3、5 行。黑棋明明已经堵在中间了，为什么还要发愁？

[试走「守不住的缺口」](https://svc1996-code.github.io/fifo-five/?example=expiry-lock)

<details>
<summary>看看黑棋还有没有办法</summary>

正挡在第 4 行的黑棋有裂纹。它还在时，你不能直接下回原位。你改走别处，它就消失了。等白棋补进来，白棋自己要消失的那枚恰好在别处，五连就保住了。

这盘棋里，黑棋能下的地方都试过了，没有一步能挡住白棋下一手取胜。

</details>

## 唯一的防守

从第 1 行第 2 列往右下看，白棋已经斜着连了四枚。黑棋只有一步能挡住，找得到吗？

[试走「唯一的防守」](https://svc1996-code.github.io/fifo-five/?example=unique-defense)

<details>
<summary>看落点</summary>

**第 5 行第 6 列。** 斜线的另一头已经到了棋盘边缘。白棋还没下满六枚，下一手不会有白棋消失。只要这里空着，白棋就能赢。

堵住这里能撑过下一手。再往后怎么防，还得接着下。

</details>

## 换个顺序，结果一样吗？

最后两盘放在一起看。黑棋在第三行左右各有两枚，中间都被白棋挡住了。轮到黑棋，你有办法让黑棋在接下来的三手里一定赢吗？

这里的三手，是黑棋走一步，白棋回一步，黑棋再走一步。

| [试走甲局](https://svc1996-code.github.io/fifo-five/?example=age-a) | [试走乙局](https://svc1996-code.github.io/fifo-five/?example=age-b) |
| --- | --- |
| [![甲局，第三行中间的白棋编号是 1](images/age-a.png)](https://svc1996-code.github.io/fifo-five/?example=age-a) | [![乙局，右下角的白棋编号是 1](images/age-b.png)](https://svc1996-code.github.io/fifo-five/?example=age-b) |

<details>
<summary>提示</summary>

看看两盘棋里编号为 1 的白棋在哪里。下一手轮到白棋时，哪个位置会空出来？

</details>

<details>
<summary>看走法和答案</summary>

两盘都试试先把黑棋下在**第 1 行第 2 列**。

**甲局能赢。** 白棋无论走到哪里，堵在第三行中间的那枚都会消失。黑棋下一手正好补进去，连成五枚。黑棋这两次消失的都是第一行的棋，第三行保得住。

**乙局没法保证三手内赢。** 白棋先消失的是右下角那枚，中间还堵着。即使黑棋第一步换个走法，白棋也总有办法撑过这三手。再往后谁能赢，还没有定论。

两盘只调换了白棋最初两手的顺序。所以找不到空位时，不妨想想，对手下一手会给你让出哪里？

</details>

<details>
<summary>想保存棋谱，带到自己的棋盘上试？</summary>

保存下面的文件，在棋盘上选「同机双人」，点「棋谱」里的「导入棋谱」。

[第五枚](records/false-five.json)　·　[两头空](records/expiring-threat.json)　·　[守不住的缺口](records/expiry-lock.json)　·　[唯一的防守](records/unique-defense.json)　·　[甲局](records/age-a.json)　·　[乙局](records/age-b.json)

</details>

[自己开一局](https://svc1996-code.github.io/fifo-five/)　·　[多留一枚，会更容易赢吗？](../experiments/README.md)　·　[回到游戏介绍](../README.md)
