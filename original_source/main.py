
import random


# ==================================
# 一、遊戲初始化
# ==================================

def show_intro():
    """顯示遊戲介紹與規則"""
    print("=" * 35)
    print("       歡迎來到學分大作戰！")
    print("=" * 35)
    print("遊戲人數：2～3 人")
    print("棋盤格數：24 格")
    print("每位玩家：12 回合")
    print("答對問題：獲得 2 學分")
    print("答錯問題：獲得 0 學分")
    print("最終學分最高者獲勝！")
    print("=" * 35)



def setup_players():
    """設定玩家人數及名稱"""

    while True:
        print("\n請選擇遊戲人數：")
        print("1. 兩位玩家")
        print("2. 三位玩家")

        num = input("請輸入選項（1或2）：").strip()

        if num == "1":
            num = 2
            break
        elif num == "2":
            num = 3
            break
        else:
            print("輸入錯誤！請輸入1或2。")

    players = []

    for i in range(num):
        name = input(f"請輸入第{i+1}位玩家名稱：")

        players.append({
            "name": name,
            "position": -1,
            "credits": 0,
            "rounds": 0
        })

    return players




def initialize_game(players):
    """初始化玩家位置、學分、回合數及題目池"""
    global available_cards

    for player in players:
        player["position"] = -1
        player["credits"] = 0
        player["rounds"] = 0

    # 每場新遊戲都重新放入全部題目
    available_cards = list(event_cards.keys())

    print("\n遊戲準備完成！所有玩家從起點出發。")



# ==================================
# 二、玩家移動
# ==================================

def roll_dice():
    """擲骰並依照點數決定移動步數"""
    dice = random.randint(1, 6)

    if dice <= 2:
        steps = 1
    elif dice <= 4:
        steps = 2
    else:
        steps = 3

    print(f"擲出 {dice} 點，前進 {steps} 格！")

    return steps


def move_player(player):
    """移動玩家一格，並更新所在位置"""
    player["position"] = (player["position"] + 1) % 24
    return player["position"]


def show_player_position(player):
    """顯示玩家目前所在位置"""
    print(
        f"{player['name']} 目前位於第"
        f"{player['position'] + 1}格"
    )


# ==================================
# 三、課程事件與答題系統
# ==================================

# 以下為示範題庫，可替換成自己的48張事件卡
event_cards = {
    1: {
        "question": "下列哪一個是 Python 的輸出指令？",
        "options": ["A. print()", "B. input()", "C. int()", "D. range()"],
        "answer": "A"
    },
    2: {
        "question": "人體主要的呼吸器官是？",
        "options": ["A. 心臟", "B. 肺臟", "C. 胃", "D. 肝臟"],
        "answer": "B"
    },
    3: {
        "question": "1 + 1 等於多少？",
        "options": ["A. 1", "B. 3", "C. 2", "D. 4"],
        "answer": "C"
    },
    4: {
        "question": "下列哪一個是水的化學式？",
        "options": ["A. CO2", "B. O2", "C. NaCl", "D. H2O"],
        "answer": "D"
    },
    5: {
        "question": "地球繞著哪個天體公轉？",
        "options": ["A. 太陽", "B. 月球", "C. 火星", "D. 木星"],
        "answer": "A"
    },
    6: {
        "question": "英文單字 Apple 的中文意思是？",
        "options": ["A. 香蕉", "B. 蘋果", "C. 橘子", "D. 葡萄"],
        "answer": "B"
    },
    7: {
        "question": "人體血液主要由哪個器官推動循環？",
        "options": ["A. 肺臟", "B. 腎臟", "C. 心臟", "D. 胃"],
        "answer": "C"
    },
    8: {
        "question": "下列哪一個是偶數？",
        "options": ["A. 3", "B. 5", "C. 7", "D. 8"],
        "answer": "D"
    },
    9: {
        "question": "植物進行光合作用主要需要什麼？",
        "options": ["A. 陽光", "B. 塑膠", "C. 沙子", "D. 石頭"],
        "answer": "A"
    },
    10: {
        "question": "世界上面積最大的海洋是？",
        "options": ["A. 大西洋", "B. 太平洋", "C. 印度洋", "D. 北冰洋"],
        "answer": "B"
    },
    11: {
        "question": "下列哪一個是哺乳類動物？",
        "options": ["A. 鯊魚", "B. 青蛙", "C. 鯨魚", "D. 烏龜"],
        "answer": "C"
    },
    12: {
        "question": "一年有幾個月？",
        "options": ["A. 10", "B. 11", "C. 13", "D. 12"],
        "answer": "D"
    },
    13: {
        "question": "下列哪個是台灣的首都所在城市？",
        "options": ["A. 台北", "B. 台南", "C. 高雄", "D. 台中"],
        "answer": "A"
    },
    14: {
        "question": "英文單字 Book 的意思是？",
        "options": ["A. 桌子", "B. 書本", "C. 椅子", "D. 電腦"],
        "answer": "B"
    },
    15: {
        "question": "下列哪個是基本的物理量？",
        "options": ["A. 速度", "B. 面積", "C. 長度", "D. 力"],
        "answer": "C"
    },
    16: {
        "question": "下列哪個是合法的 Python 變數名稱？",
        "options": ["A. 2name", "B. my-name", "C. class", "D. my_name"],
        "answer": "D"
    },
    17: {
        "question": "台灣位於哪個洲？",
        "options": ["A. 亞洲", "B. 歐洲", "C. 非洲", "D. 南美洲"],
        "answer": "A"
    },
    18: {
        "question": "人體最大的器官是？",
        "options": ["A. 心臟", "B. 皮膚", "C. 肺臟", "D. 胃"],
        "answer": "B"
    },
    19: {
        "question": "下列哪個是化學變化？",
        "options": ["A. 冰融化", "B. 紙張撕開", "C. 木材燃燒", "D. 水蒸發"],
        "answer": "C"
    },
    20: {
        "question": "下列哪個是音樂的基本元素？",
        "options": ["A. 重量", "B. 溫度", "C. 面積", "D. 節奏"],
        "answer": "D"
    },
    21: {
        "question": "下列哪個是民主政治的重要原則？",
        "options": ["A. 主權在民", "B. 君主專制", "C. 世襲制度", "D. 獨裁統治"],
        "answer": "A"
    },
    22: {
        "question": "下列哪個是經濟學中的生產要素？",
        "options": ["A. 天氣", "B. 土地", "C. 顏色", "D. 音樂"],
        "answer": "B"
    },
    23: {
        "question": "下列哪個是生物的遺傳物質？",
        "options": ["A. 水", "B. 脂肪", "C. DNA", "D. 澱粉"],
        "answer": "C"
    },
    24: {
        "question": "下列哪個是歷史研究的重要依據？",
        "options": ["A. 想像", "B. 傳聞", "C. 猜測", "D. 史料"],
        "answer": "D"
    }
}


available_cards = list(event_cards.keys())


def get_event_card():
    """隨機抽取尚未出現的題目，全部抽完後重新開始"""
    global available_cards

    if not available_cards:
        print("\n本輪所有題目都已出現，開始新的一輪！")
        available_cards = list(event_cards.keys())

    card_id = random.choice(available_cards)
    available_cards.remove(card_id)

    return event_cards[card_id]



def show_question(card):
    """顯示課程事件卡上的題目與選項"""
    print("\n========== 課程事件卡 ==========")
    print(card["question"])

    for option in card["options"]:
        print(option)


def check_answer(card):
    """接收玩家答案並判斷是否正確"""
    while True:
        answer = input("請輸入答案（A/B/C/D）：").strip().upper()

        if answer in ["A", "B", "C", "D"]:
            break

        print("輸入錯誤，請重新輸入！")

    if answer == card["answer"]:
        print("回答正確！獲得 2 學分！")
        return True
    else:
        print(f"回答錯誤！正確答案是 {card['answer']}。")
        return False


# ==================================
# 四、學分計算
# ==================================

def calculate_credits(player, correct):
    """根據答題結果增加學分"""
    if correct:
        player["credits"] += 2
    else:
        player["credits"] += 0


def show_score(players):
    """顯示所有玩家目前累積的學分"""
    print("\n========== 目前學分 ==========")

    for player in players:
        print(
            f"{player['name']}："
            f"{player['credits']} 學分"
        )


# ==================================
# 五、回合控制
# ==================================


def play_turn(player):
    """執行單一玩家的一個完整回合"""

    print("\n" + "=" * 35)
    print(f"輪到 {player['name']}！")
    print(f"目前是第 {player['rounds'] + 1} 回合")
    print("=" * 35)

    steps = roll_dice()

    # 每移動一格，就完成該格的課程事件
    for i in range(steps):
        move_player(player)
        show_player_position(player)

        # 隨機抽取尚未出現過的題目
        card = get_event_card()

        show_question(card)
        correct = check_answer(card)
        calculate_credits(player, correct)

    player["rounds"] += 1

    print(f"\n{player['name']} 本回合結束！")
    print(f"目前累積學分：{player['credits']}")



def check_game_end(players):
    """檢查所有玩家是否完成12回合"""
    for player in players:
        if player["rounds"] < 12:
            return False

    return True


# ==================================
# 六、遊戲結算
# ==================================

def show_final_result(players):
    """顯示最終學分與遊戲排名"""

    print("\n" + "=" * 35)
    print("          遊戲結束！")
    print("          最終成績")
    print("=" * 35)

    ranking = sorted(
        players,
        key=lambda player: player["credits"],
        reverse=True
    )

    for i, player in enumerate(ranking):
        print(
            f"第{i+1}名：{player['name']} "
            f"- {player['credits']} 學分"
        )

    highest_score = ranking[0]["credits"]

    winners = [
        player["name"]
        for player in ranking
        if player["credits"] == highest_score
    ]

    if len(winners) == 1:
        print(f"\n恭喜 {winners[0]} 獲得勝利！")
    else:
        print(f"\n平手！共同獲勝者：{', '.join(winners)}")


# ==================================
# 七、主程式
# ==================================

def main():
    """整合所有遊戲功能，控制遊戲流程"""

    show_intro()

    players = setup_players()

    initialize_game(players)

    # 輪流進行遊戲，直到所有玩家完成12回合
    while not check_game_end(players):

        for player in players:

            if player["rounds"] < 12:
                play_turn(player)

                show_score(players)

    show_final_result(players)


# 執行遊戲
if __name__ == "__main__":
    main()
