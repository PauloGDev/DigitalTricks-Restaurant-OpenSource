package com.ecommerce.digitaltricks.config;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.stereotype.Component;
import java.io.IOException;
import java.util.concurrent.ConcurrentHashMap;
@Component
public class RateLimitFilter extends OncePerRequestFilter {
    private final ConcurrentHashMap<String,Window> windows=new ConcurrentHashMap<>();
    private record Window(long start,int count) {}
    private final int limiteAuth;
    public RateLimitFilter(@org.springframework.beans.factory.annotation.Value("${app.rate-limit.auth-por-minuto:20}") int limiteAuth) { this.limiteAuth = limiteAuth; }
    @Override protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain) throws ServletException,IOException {
        String path=req.getRequestURI();
        if (req.getMethod().equals("OPTIONS") || path.contains("webhook") || path.startsWith("/ws")) {chain.doFilter(req,res);return;}
        boolean auth=path.matches("/api/(clientes/)?auth/(login|register|forgot-password|reset-password|recuperar-senha|redefinir-senha)");
        int limit=auth?limiteAuth:300;long now=System.currentTimeMillis();String key=req.getRemoteAddr()+":"+(auth?"auth":"api");
        if(windows.size()>10000) windows.entrySet().removeIf(e -> now-e.getValue().start()>60000);
        if(windows.size()>10000 && !windows.containsKey(key)){res.setStatus(429);return;}
        var win=windows.compute(key,(k,v)->v==null||now-v.start()>60000?new Window(now,1):new Window(v.start(),v.count()+1));
        if(win.count()>limit){res.setStatus(429);res.setHeader("Retry-After","60");res.setContentType("application/json");res.getWriter().write("{\"message\":\"Muitas tentativas. Aguarde um minuto.\"}");return;}
        chain.doFilter(req,res);
    }
}
