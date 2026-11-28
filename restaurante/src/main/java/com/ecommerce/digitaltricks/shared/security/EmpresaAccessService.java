package com.ecommerce.digitaltricks.shared.security;
import com.ecommerce.digitaltricks.admin.enums.PapelEmpresa;
import com.ecommerce.digitaltricks.admin.model.UsuarioEmpresa;
import com.ecommerce.digitaltricks.admin.repository.UsuarioEmpresaRepository;
import com.ecommerce.digitaltricks.shared.exception.ForbiddenException;
import org.springframework.stereotype.Service;
@Service
public class EmpresaAccessService {
    private final UsuarioEmpresaRepository vinculos;
    public EmpresaAccessService(UsuarioEmpresaRepository vinculos) { this.vinculos = vinculos; }
    public UsuarioEmpresa exigirVinculo(String username, Long empresaId) {
        if (username == null || empresaId == null) throw new ForbiddenException("Acesso ao restaurante negado");
        return vinculos.findByUsuarioUsernameAndAtivoTrue(username).stream()
            .filter(v -> v.getEmpresa().getId().equals(empresaId)).findFirst()
            .orElseThrow(() -> new ForbiddenException("Acesso ao restaurante negado"));
    }
    public void exigirGestao(String username, Long empresaId) {
        PapelEmpresa papel = exigirVinculo(username, empresaId).getPapel();
        if (papel != PapelEmpresa.DONO && papel != PapelEmpresa.GERENTE)
            throw new ForbiddenException("A operação exige dono ou gerente do restaurante");
    }
}
