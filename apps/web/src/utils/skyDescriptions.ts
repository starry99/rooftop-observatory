export const CONSTELLATION_KO: Record<string, string> = {
  And: "안드로메다자리",
  Aqr: "물병자리",
  Aql: "독수리자리",
  Ari: "양자리",
  Aur: "마차부자리",
  Boo: "목동자리",
  CMa: "큰개자리",
  CMi: "작은개자리",
  Cap: "염소자리",
  Car: "용골자리",
  Cas: "카시오페이아자리",
  Cen: "센타우루스자리",
  Cep: "세페우스자리",
  Cet: "고래자리",
  Cnc: "게자리",
  Col: "비둘기자리",
  CrA: "남쪽왕관자리",
  CrB: "북쪽왕관자리",
  Crt: "컵자리",
  Cru: "남십자자리",
  Crv: "까마귀자리",
  CVn: "사냥개자리",
  Cyg: "백조자리",
  Del: "돌고래자리",
  Dra: "용자리",
  Eri: "에리다누스자리",
  Gem: "쌍둥이자리",
  Gru: "두루미자리",
  Her: "허큘리스자리",
  Hya: "바다뱀자리",
  Leo: "사자자리",
  Lep: "토끼자리",
  Lib: "천칭자리",
  Lup: "이리자리",
  Lyr: "거문고자리",
  Oph: "뱀주인자리",
  Ori: "오리온자리",
  Pav: "공작자리",
  Peg: "페가수스자리",
  Per: "페르세우스자리",
  Phe: "봉황자리",
  PsA: "남쪽물고기자리",
  Psc: "물고기자리",
  Pup: "고물자리",
  Sco: "전갈자리",
  Sgr: "궁수자리",
  Tau: "황소자리",
  TrA: "남쪽삼각형자리",
  Tri: "삼각형자리",
  UMa: "큰곰자리",
  UMi: "작은곰자리",
  Vel: "돛자리",
  Vir: "처녀자리",
};

export const SOLAR_SYSTEM_DESCRIPTIONS: Record<string, string> = {
  moon: "지구의 유일한 자연 위성으로, 약 29.5일 주기로 차고 기우는 위상 변화를 보여줍니다.",
  mercury: "태양에 가장 가까운 행성으로, 달처럼 크레이터가 많고 초승달 같은 위상 변화를 보입니다.",
  venus: "두꺼운 황산 구름이 태양빛을 강하게 반사해 밤하늘에서 달 다음으로 밝게 빛나는 샛별입니다.",
  mars: "산화철 먼지 때문에 붉게 빛나는 행성으로, 극지방의 흰 극관을 관측할 수 있습니다.",
  jupiter: "태양계에서 가장 큰 가스 행성입니다. 적도의 줄무늬와 대적반, 4개의 갈릴레이 위성이 유명합니다.",
  saturn: "얼음과 암석 조각으로 이루어진 아름다운 고리를 가진 가스 행성입니다.",
  uranus: "자전축이 약 98도 기울어져 옆으로 누운 채 공전하는 청록빛 얼음 행성입니다.",
  neptune: "태양계 가장 바깥을 도는 깊고 푸른빛의 얼음 행성입니다.",
};

export const STAR_KO_INFO: Record<string, { koName: string; desc: string }> = {
  Sirius: {
    koName: "시리우스",
    desc: "밤하늘에서 가장 밝은 항성(-1.44등성)으로, 겨울철 대삼각형을 이룹니다.",
  },
  Canopus: {
    koName: "카노푸스",
    desc: "밤하늘에서 두 번째로 밝은 별이며, 예로부터 장수를 상징하는 노인성으로 불렸습니다.",
  },
  Arcturus: {
    koName: "아르크투루스",
    desc: "봄철 밤하늘에서 가장 밝게 빛나는 주황빛 거성입니다.",
  },
  Vega: {
    koName: "직녀성 (베가)",
    desc: "여름철 대삼각형의 꼭짓점을 이루는 푸른빛 별로, 칠월칠석 설화의 직녀별입니다.",
  },
  Capella: {
    koName: "카펠라",
    desc: "겨울철 북쪽 하늘 높이 빛나는 밝은 황색 거성으로, 사실 네 개의 별이 모인 다중성입니다.",
  },
  Rigel: {
    koName: "리겔",
    desc: "오리온자리의 발끝에서 강렬한 청백색으로 빛나는 초거성입니다.",
  },
  Procyon: {
    koName: "프로키온",
    desc: "시리우스, 베텔게우스와 함께 겨울철 대삼각형을 이루는 밝은 별입니다.",
  },
  Betelgeuse: {
    koName: "베텔게우스",
    desc: "오리온자리 어깨에 자리한 붉은 적색 초거성으로, 겨울철 대삼각형의 한 축입니다.",
  },
  Altair: {
    koName: "견우성 (알타이르)",
    desc: "여름철 대삼각형을 이루며 매우 빠르게 자전하는 칠월칠석 설화의 견우별입니다.",
  },
  Aldebaran: {
    koName: "알데바란",
    desc: "황소자리의 붉은 눈동자처럼 빛나는 오렌지색 거성입니다.",
  },
  Spica: {
    koName: "스피카",
    desc: "처녀자리의 가장 밝은 청백색 별로, 봄철 대곡선의 끝을 장식합니다.",
  },
  Antares: {
    koName: "안타레스",
    desc: "전갈자리 심장에서 붉게 타오르는 초거성으로, 이름에 '화성의 라이벌'이라는 뜻이 있습니다.",
  },
  Pollux: {
    koName: "폴룩스",
    desc: "쌍둥이자리에서 가장 밝은 주황빛 별로, 외계 행성이 발견된 거성입니다.",
  },
  Fomalhaut: {
    koName: "포말하우트",
    desc: "가을철 남쪽 하늘에서 홀로 외롭게 빛나는 '가을의 왕별'입니다.",
  },
  Deneb: {
    koName: "데네브",
    desc: "백조자리의 꼬리에 해당하는 초거성으로, 여름철 대삼각형을 이룹니다.",
  },
  Regulus: {
    koName: "레굴루스",
    desc: "사자자리의 심장에 위치한 푸른별로, 봄철 밤하늘을 대표하는 1등성입니다.",
  },
  Castor: {
    koName: "카스토르",
    desc: "쌍둥이자리의 형 별에 해당하며, 실제로는 여섯 개의 별이 묶여 있습니다.",
  },
  Bellatrix: {
    koName: "벨라트릭스",
    desc: "오리온자리의 왼쪽 어깨를 이루는 청백색 거성입니다.",
  },
  Alnilam: {
    koName: "알닐람",
    desc: "오리온자리 허리띠(삼태성)의 한가운데서 빛나는 거대한 청색 초거성입니다.",
  },
  Alnitak: {
    koName: "알니타크",
    desc: "오리온자리 삼태성의 동쪽 끝 별로, 근처에 유명한 말머리성운이 있습니다.",
  },
  Dubhe: {
    koName: "두베",
    desc: "북두칠성 국자의 끝부분을 이루며 북극성을 찾는 길잡이가 되는 별입니다.",
  },
  Alioth: {
    koName: "알리오트",
    desc: "북두칠성에서 가장 밝게 빛나는 별입니다.",
  },
  Alkaid: {
    koName: "알카이드",
    desc: "북두칠성 손잡이의 맨 끝에서 빛나는 푸른별입니다.",
  },
  Polaris: {
    koName: "북극성 (폴라리스)",
    desc: "천구의 북극 바로 옆에 있어 밤새 거의 움직이지 않고 항상 북쪽을 알려주는 길잡이별입니다.",
  },
  Algol: {
    koName: "알골",
    desc: "두 별이 서로를 가리며 주기적으로 밝기가 변하는 유명한 식쌍성('악마의 별')입니다.",
  },
};

export function getStarDescription(name: string, con: string, mag: number): {
  displayName: string;
  subtitle: string;
  description: string;
} {
  const conKo = CONSTELLATION_KO[con] ?? con ?? "밤하늘";
  const info = STAR_KO_INFO[name];
  if (info) {
    return {
      displayName: `${info.koName} (${name})`,
      subtitle: `${conKo} · 겉보기 등급 ${mag.toFixed(2)}등성`,
      description: info.desc,
    };
  }
  return {
    displayName: name,
    subtitle: `${conKo} · 겉보기 등급 ${mag.toFixed(2)}등성`,
    description: `${conKo}에서 맨눈으로도 또렷하게 보이는 ${mag <= 2.0 ? "밝은 2등성 이상" : "주요"} 항성입니다.`,
  };
}
