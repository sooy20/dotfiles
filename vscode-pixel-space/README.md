# 🪐 vscode-pixel-space

> *에디터 뒤로 픽셀 우주가 흘러간다...*

![vscode-pixel-space preview](preview.png)

VS Code 화면 위에 은은하게 깔리는 **도트 픽셀 우주** 레이어.
Dracula 팔레트에 맞춰서 별, 별똥별, 행성, UFO, 우주비행사가 떠다니고 타이핑할 때마다 별가루가 튄다.

---

## ✨ 들어있는 것

| | 내용 |
|---|---|
| ✦ 픽셀 별 | 네모 도트 별 70개. 큰 별은 가끔 십자로 번쩍 |
| 🌠 별똥별 | 계단식 도트 꼬리, 9~22초마다 하나씩 |
| 🪐 토성 ×2 | 줄무늬 + 카시니 간극 고리 + 고리 그림자. 보라 / 청록 두 개 |
| 🌍 지구형 | 바다, 대륙, 극지방, 대기 테두리, 공전하는 위성 |
| 🔴 화성형 | 크레이터 얼룩 + 극관 |
| 🟡 금성형 | 소용돌이 구름 |
| 🛸 UFO | 2~5분마다 화면을 가로지르며 빔을 한 번 쏨 |
| 👨‍🚀 우주비행사 | 3~6분마다 천천히 표류하며 빙글빙글 (도트 회전 16프레임) |
| ⌨️ 타이핑 스파클 | 에디터 커서에서 도트 별가루가 톡 |

행성은 전부 캔버스에 도트로 직접 찍고(Bayer 디더링 음영), 표면이 천천히 자전한다.
움직임은 전부 `steps()`로 끊어서 레트로 게임 느낌.

---

## 🔭 설치

1. VS Code 확장 **[Custom CSS and JS Loader](https://marketplace.visualstudio.com/items?itemName=be5invis.vscode-custom-css)** 설치
2. 이 폴더의 `stars.css`, `stars.js`를 `~/.vscode-stars/`에 복사
3. `settings.json`에 추가 (`<USER>`는 본인 계정 이름)

```jsonc
"vscode_custom_css.imports": [
  "file:///Users/<USER>/.vscode-stars/stars.css",
  "file:///Users/<USER>/.vscode-stars/stars.js"
]
```

4. `Cmd+Shift+P` → **Enable Custom CSS and JS** (이후 수정할 땐 **Reload Custom CSS and JS**)
5. VS Code 완전히 껐다 켜기

> "설치가 손상된 것 같다"는 경고가 뜨는데, 이 확장을 쓰면 원래 뜨는 거라 무시해도 된다.

---

## 🔮 커스터마이즈

`stars.js` 맨 위에서 조절:

```js
STAR_COUNT       // 별 개수
METEOR_MIN_GAP   // 별똥별 간격 (ms)
UFO_FIRST        // 켜고 나서 첫 UFO까지 (ms 범위)
UFO_GAP          // 이후 UFO 간격
ASTRO_FIRST      // 켜고 나서 첫 우주비행사까지 (ms 범위)
ASTRO_GAP        // 이후 우주비행사 간격
SPARKLE          // 타이핑 스파클 on/off
PX               // 도트 1칸 크기 (3으로 올리면 더 투박하게)
SPIN_TICK        // 행성 자전 프레임 간격
PLANETS          // 행성 종류/위치/크기/색 (type: saturn · terran · rocky · venus)
```

전체 밝기는 `stars.css`의 `#sooy-starfield { opacity: 0.6 }`.

---

## 🌑 참고

- 타이핑 스파클은 코드 에디터에서만 동작 (터미널·웹뷰 패널은 키 입력이 안 잡힘)
- 시스템 설정에서 "동작 줄이기"를 켜두면 별똥별·UFO·우주비행사·스파클·자전이 꺼짐
