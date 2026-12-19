/* ===========================================
    메인 히어로 : 재정 대시보드
    - FinDash : 2~4번 탭 차트 (HTML 의 data-* 값으로 막대/꺾은선/도넛/진도율 그리기)
      · 막대      : .bar[data-val]  ÷ 차트 data-max  → 높이(%)
      · 진도율    : .fd-progress[data-val][data-total]
      · 도넛      : .fd-comp-list li[data-pct][data-color]
      · 추이 꺾은선 : 막대 꼭지점 연결 (.fd-trend)
      · GDP 대비  : .fd-combo li[data-gdp] ÷ data-line-min/max
    - 탭 전환 / 자동재생
=========================================== */

var FinDash = (function($){
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function num(v){ return parseFloat(String(v).replace(/,/g, '')) || 0; }

    // 0 → 목표값으로 자라나는 애니메이션
    function grow(el, prop, value){
        if (reduce){ el.style[prop] = value; return; }
        el.style.transition = 'none';
        el.style[prop] = '0';
        void el.offsetWidth;
        el.style.transition = '';
        el.style[prop] = value;
    }
    // 선 그리기 애니메이션
    function drawPath(path){
        if (!path || reduce || !path.getTotalLength) return;
        var len = path.getTotalLength();
        path.style.transition = 'none';
        path.style.strokeDasharray = len;
        path.style.strokeDashoffset = len;
        void path.getBoundingClientRect();
        path.style.transition = '';
        path.style.strokeDashoffset = 0;
    }
    // 나중에 나타나는 요소(점/라벨) 페이드
    function reveal($box){
        if (reduce) return;
        $box.addClass('fx-hide'); void $box[0].offsetWidth;
        setTimeout(function(){ $box.removeClass('fx-hide'); }, 20);
    }
    function svgSize(svg, w, h){
        svg.setAttribute('width', w); svg.setAttribute('height', h);
        svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    }
    function pathD(pts){
        return pts.map(function(p, i){ return (i ? 'L' : 'M') + p[0].toFixed(2) + ' ' + p[1].toFixed(2); }).join('');
    }

    // 세로 막대 공통 (.fd-gbar / .fd-trend / .fd-combo)
    function drawBars($p){
        $p.find('.fd-gbar, .fd-trend, .fd-combo').each(function(){
            var max = num($(this).attr('data-max')) || 1;
            $(this).find('.bar').each(function(){
                grow(this, 'height', Math.min(num($(this).attr('data-val')) / max * 100, 100) + '%');
            });
        });
    }

    // 진도율 막대
    function drawProgress($p){
        $p.find('.fd-progress').each(function(){
            var v = num($(this).attr('data-val')), t = num($(this).attr('data-total')) || 1;
            grow($(this).find('.fill')[0], 'width', Math.min(v / t * 100, 100) + '%');
        });
    }

    // 최근 5년 추이 : 막대 꼭지점을 잇는 꺾은선 + 점
    function drawTrend($p){
        $p.find('.fd-trend').each(function(){
            var $c = $(this), $plot = $c.find('.fd-trend-plot'), svg = $c.find('.fd-trend-line')[0],
                max = num($c.attr('data-max')) || 1, ph = $plot.height(), top = $plot.position().top,
                color = $c.closest('.fd-flow-exp').length ? '#A71920' : '#173E8D', pts = [];
            $plot.find('li').each(function(){
                var $b = $(this).find('.bar'), x = $plot.position().left + this.offsetLeft + this.offsetWidth / 2;
                pts.push([x, top + ph - Math.min(num($b.attr('data-val')) / max, 1) * ph]);
            });
            svgSize(svg, $c.width(), $c.height());
            svg.innerHTML = '<path class="line-path" d="' + pathD(pts) + '" fill="none" stroke="' + color + '" stroke-width="2"/>' +
                pts.map(function(p){ return '<circle class="line-dot" cx="' + p[0] + '" cy="' + p[1].toFixed(2) + '" r="4.5" fill="' + color + '" stroke="#fff" stroke-width="2"/>'; }).join('');
            drawPath($(svg).find('.line-path')[0]);
            reveal($c);
        });
    }

    // 구성비 도넛 (12시 방향부터 시계방향, 목록 역순으로 배치)
    function drawDonut($p){
        $p.find('.fd-comp').each(function(){
            var $box = $(this).find('.fd-donut'), R = 50, r = 22.29, mid = (R + r) / 2, w = R - r,
                C = 2 * Math.PI * mid, items = [], acc = 0, html = '';
            $(this).find('.fd-comp-list li').each(function(){
                var col = $(this).attr('data-color'), pct = num($(this).attr('data-pct'));
                $(this).find('.name i').css('background', col);
                items.push({pct: pct, col: col});
            });
            items.reverse();
            $box.find('svg, .fd-donut-lbl').remove();
            var base = items[items.length - 1];  // 가장 큰 항목(목록 첫 번째)을 바탕 링으로
            html += '<circle cx="' + R + '" cy="' + R + '" r="' + mid + '" fill="none" stroke="' + base.col + '" stroke-width="' + w + '"/>';
            $.each(items, function(i, it){
                var len = it.pct / 100 * C;
                if (it !== base && len > 0){
                    html += '<circle class="seg" data-len="' + len + '" cx="' + R + '" cy="' + R + '" r="' + mid + '" fill="none" stroke="' + it.col + '" stroke-width="' + w + '"' +
                        ' stroke-dasharray="0 ' + C + '" stroke-dashoffset="' + (-acc / 100 * C) + '" transform="rotate(-90 ' + R + ' ' + R + ')"/>';
                }
                it.start = acc; acc += it.pct;
            });
            var svg = $('<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + html + '</svg>')[0];
            svgSize(svg, R * 2, R * 2);
            $box.append(svg);
            // 비율 라벨 : 조각 가운데 각도의 바깥쪽
            var cx = 12 + R, cy = 8 + R;
            $.each(items, function(_, it){
                if (it.pct <= 0) return;
                var a = (it.start + it.pct / 2) / 100 * Math.PI * 2, out = it.pct < 3,
                    x = cx + Math.sin(a) * (R - 2), y = cy - Math.cos(a) * (R - 2);
                if (out){
                    // 아주 작은 조각 : 지시선 + 바깥 라벨
                    var sx = R + Math.sin(a) * mid, sy = R - Math.cos(a) * mid, ex = sx + 20, ey = sy - 20;
                    $(svg).append(document.createElementNS('http://www.w3.org/2000/svg', 'path'));
                    $(svg).children('path').last().attr({d: 'M' + sx + ' ' + sy + 'L' + ex + ' ' + ey + 'H' + (ex + 14), fill: 'none', stroke: it.col, 'class': 'line-dot'});
                    x = 12 + ex + 16; y = 8 + ey;
                }
                $('<span class="fd-donut-lbl' + (out ? ' is-out' : '') + '"></span>').text(it.pct + '%')
                    .css({left: x, top: y, color: it.col === '#DDE4ED' || it.col === '#BFC8D3' ? '#596584' : it.col}).appendTo($box);
            });
            // 조각 그리기
            $box.find('circle.seg').each(function(){
                var c = this, len = $(c).attr('data-len');
                if (reduce){ c.setAttribute('stroke-dasharray', len + ' ' + C); return; }
                setTimeout(function(){ c.style.strokeDasharray = len + ' ' + C; }, 30);
            });
            reveal($box);
        });
    }

    // 국가채무 총 규모 : GDP 대비 꺾은선 (중앙정부 채무 막대 가운데를 연결)
    function drawCombo($p){
        $p.find('.fd-combo').each(function(){
            var $c = $(this), svg = $c.find('.fd-combo-line')[0], H = $c.height(),
                min = num($c.attr('data-line-min')), max = num($c.attr('data-line-max')) || 100, pts = [];
            $c.find('.gdp-val').remove();
            $c.find('.fd-combo-plot li').each(function(){
                var b = $(this).find('.c-debt-central')[0], g = num($(this).attr('data-gdp')),
                    x = this.offsetLeft + b.offsetLeft + b.offsetWidth / 2,
                    y = (max - g) / (max - min) * H;
                pts.push([x, y]);
                $('<span class="gdp-val" aria-hidden="true"></span>').text($(this).attr('data-gdp') + '%')
                    .css({left: x, top: y + 8}).appendTo($c);
            });
            svgSize(svg, $c.width(), H);
            svg.innerHTML = '<path class="line-path" d="' + pathD(pts) + '" fill="none" stroke="#75C0D1" stroke-width="2"/>' +
                pts.map(function(p){ return '<circle class="line-dot" cx="' + p[0] + '" cy="' + p[1].toFixed(2) + '" r="4.8" fill="#75C0D1" stroke="#fff" stroke-width="1.6"/>'; }).join('');
            drawPath($(svg).find('.line-path')[0]);
            reveal($c);
        });
    }

    function draw($panel){
        $panel = $($panel);
        if (!$panel.find('.fd-dash').length) return;
        drawBars($panel); drawProgress($panel); drawTrend($panel); drawDonut($panel); drawCombo($panel);
    }
    return { draw: draw };
})(jQuery);

(function(){
    var $hero = $('.fin-hero');
    if (!$hero.length) return;
    var $tabs = $hero.find('[role="tab"]'),
        $panels = $hero.find('.fh-panel'),
        $bgs = $hero.find('.fh-bg'),
        $pause = $hero.find('.dash-btn.pause'),
        idx = 0, timer = null, paused = false, hold = false, DELAY = 6000,
        MAX_TABS = 4; // 관리자 등록 액션 중 메인 노출 최대 갯수 (1번 '모두의재정' 고정 포함)

    // 최대 갯수를 넘는 탭/패널은 노출하지 않음
    if ($tabs.length > MAX_TABS) {
        $tabs.slice(MAX_TABS).each(function(){ $('#' + $(this).attr('aria-controls')).remove(); }).remove();
        $tabs = $tabs.slice(0, MAX_TABS);
        $panels = $hero.find('.fh-panel');
    }

    function setTab(i, focus){
        idx = (i + $tabs.length) % $tabs.length;
        var theme = $panels.eq(idx).data('theme');
        $tabs.removeClass('is-active').attr({'aria-selected': 'false', tabindex: '-1'})
            .eq(idx).addClass('is-active').attr({'aria-selected': 'true', tabindex: '0'});
        // 탭 목록이 가로로 넘칠 때 현재 탭이 보이도록 가운데로 스크롤
        var list = $tabs.parent()[0], cur = $tabs[idx];
        if (list && list.scrollWidth > list.clientWidth) {
            var left = list.scrollLeft + (cur.getBoundingClientRect().left - list.getBoundingClientRect().left) - (list.clientWidth - cur.offsetWidth) / 2;
            if (list.scrollTo) list.scrollTo({left: left, behavior: 'smooth'}); else list.scrollLeft = left;
        }
        if (focus) $tabs.eq(idx).focus();
        $panels.removeClass('is-active').attr('hidden', true)
            .eq(idx).addClass('is-active').removeAttr('hidden');
        FinDash.draw($panels.eq(idx)); // 차트 그리기 (막대 성장 애니메이션)
        $bgs.removeClass('is-active').filter('.bg-' + theme).addClass('is-active');
        $hero[0].className = $hero[0].className.replace(/\btheme-\S+/g, '') + ' theme-' + theme;
    }
    function play(){
        clearInterval(timer);
        if (!paused && !hold) timer = setInterval(function(){ setTab(idx + 1); }, DELAY);
    }

    $tabs.on('click', function(){ setTab($tabs.index(this)); play(); });
    $tabs.on('keydown', function(e){
        var k = e.keyCode, n = null;
        if (k === 37) n = idx - 1; else if (k === 39) n = idx + 1;
        else if (k === 36) n = 0; else if (k === 35) n = $tabs.length - 1;
        if (n !== null){ e.preventDefault(); setTab(n, true); }
    });
    $pause.on('click', function(){
        paused = !paused;
        $(this).toggleClass('is-paused', paused)
            .attr({'aria-label': paused ? '자동재생 시작' : '자동재생 일시정지', 'aria-pressed': String(paused)});
        play();
    });
    // 마우스를 올리거나 포커스가 들어오면 잠시 멈춤
    $hero.on('mouseenter focusin', function(){ hold = true; play(); })
         .on('mouseleave', function(){ hold = $.contains($hero[0], document.activeElement); play(); })
         .on('focusout', function(e){ if (!e.relatedTarget || !$.contains($hero[0], e.relatedTarget)) { hold = $hero.is(':hover'); play(); } });

    setTab(0);
    play();
})();
