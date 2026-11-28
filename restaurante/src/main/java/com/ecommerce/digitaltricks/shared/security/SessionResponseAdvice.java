package com.ecommerce.digitaltricks.shared.security;
import com.ecommerce.digitaltricks.admin.dto.AuthResponse;
import com.ecommerce.digitaltricks.customer.dto.ClienteAuthResponse;
import org.springframework.core.MethodParameter;
import org.springframework.http.*;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.server.*;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;
@RestControllerAdvice
public class SessionResponseAdvice implements ResponseBodyAdvice<Object> {
    private final SessionService sessions; private final SessionCookies cookies;
    public SessionResponseAdvice(SessionService sessions,SessionCookies cookies) { this.sessions=sessions;this.cookies=cookies; }
    @Override public boolean supports(MethodParameter type,Class<? extends HttpMessageConverter<?>> converter) { return true; }
    @Override public Object beforeBodyWrite(Object body,MethodParameter type,MediaType content,Class<? extends HttpMessageConverter<?>> converter,ServerHttpRequest request,ServerHttpResponse response) {
        String token=body instanceof AuthResponse a?a.getToken():body instanceof ClienteAuthResponse c?c.token():null;
        if (token!=null) response.getHeaders().add(HttpHeaders.SET_COOKIE,cookies.value(sessions.create(token),30));
        return body;
    }
}
