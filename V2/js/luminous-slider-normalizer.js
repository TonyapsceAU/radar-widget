(function() {
    function f(r) {
        if (!r || r.type !== 'range') return;
        var mn = parseFloat(r.min || '0'),
        mx = parseFloat(r.max || '100'),
        v = parseFloat(r.value);
        if (isNaN(v)) v = (mn + mx) / 2;
        var p = mx > mn ? ((v - mn) / (mx - mn)) * 100 : 50;
        r.style.setProperty('--progress', p + '%');
        r.style.removeProperty('--slider-fill');
    }

    function all() {
        document.querySelectorAll('input[type="range"], .lumi-slider').forEach(f);
    }
    document.addEventListener('input', function(e) {
        f(e.target);
    });
    document.addEventListener('change', function(e) {
        f(e.target);
    });
    window.addEventListener('message', 
        function(e) {
            var d = e && e.data;
            if (d && (d.type === 'SUPPLEMENTAL_DATA_UPDATE' || d.type === 'RESTORE_STATE')) {
                all();
                setTimeout(all, 0);
                setTimeout(all, 50);
            }
        }
    );
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', 
            function() {
                all();
                setTimeout(all, 0);
            }
        );
    }else{
        all();
        setTimeout(all, 0);
    }
})();