# 데드 서머 (DEAD SUMMER) 한글판

브라우저에서 펼쳐지는 오픈월드 좀비 게임. 원작: [Tetriss22/dead-summer](https://github.com/Tetriss22/dead-summer) (Made with Claude Fable 5.2)

**플레이:** https://sigco3111.github.io/dead-summer/

여름밤, 달, 비, 낮/밤 주기. 건물에 들어가면 지붕이 벗겨지며 내부가 보입니다. 지하철로 내려갈 수도 있습니다. 좀비는 헤드램프 불빛을 향해 달려오니 배터리 관리에 주의하세요.

이 저장소는 원작의 UI·텍스트를 한국어로 번역한 포크입니다. 원본 README는 [README.en.md](README.en.md)에 보존되어 있습니다.

## 스크린샷

![타이틀](shots/title.png)
![인게임](shots/ingame.png)
![장비](shots/inventory.png)
![도움말](shots/help.png)

## 조작법

WASD 이동 · SHIFT 달리기 · 마우스 조준 · 클릭 공격/사격 · L 헤드램프 · B 배터리 교체 · F 수색/줍기 · E 운전 · I 장비 · 1-5 단축 슬롯 · Q 저사양 모드 · F1 도움말

## 실행 방법

정적 사이트라 별도 빌드가 필요 없습니다. 로컬에서 실행하려면 저장소 루트에서 정적 서버를 띄우세요.

```bash
python3 -m http.server 8000
# http://localhost:8000 접속
```

## 한글화 내용

- HUD, 장비/인벤토리, 도움말, 토스트 메시지, 상호작용 문구 등 UI 텍스트 전체 한국어화
- 게임 내 간판·텍스처(마트, 주유소, 지하철 안내 등) 한국어화
- 한글 웹폰트 서브셋 포함 (Black Han Sans, Noto Sans KR — SIL OFL)

## 기술 스택

three.js (MIT), 순수 정적 HTML/JS, 빌드 도구 없음

## 라이선스 및 출처

- 원작 저장소에는 별도의 라이선스 파일이 없습니다. 이 포크는 원작자의 공개 저장소를 번역·배포한 것으로, 원작자가 삭제를 요청하면 비공개로 전환합니다.
- 3D 캐릭터: Sketchfab, CC BY 4.0 (최적화, 애니메이션 리타겟팅)
- 애니메이션: Quaternius (CC0)
- 폰트: Black Han Sans, Noto Sans KR (SIL Open Font License)
- 전체 목록: [CREDITS.md](CREDITS.md)
