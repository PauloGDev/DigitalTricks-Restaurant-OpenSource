package com.ecommerce.digitaltricks.config;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
@Configuration
public class WebMvcConfig implements WebMvcConfigurer {
    private final EmpresaAccessInterceptor interceptor;
    private final com.ecommerce.digitaltricks.plano.PlanoInterceptor planos;
    public WebMvcConfig(EmpresaAccessInterceptor interceptor, com.ecommerce.digitaltricks.plano.PlanoInterceptor planos) { this.interceptor = interceptor; this.planos = planos; }
    @Override public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(interceptor).addPathPatterns("/api/empresas/**", "/api/admin/empresas/**");
        registry.addInterceptor(planos).addPathPatterns("/api/empresas/**", "/api/admin/empresas/**", "/api/public/restaurantes/*/mesas/**");
    }
}
