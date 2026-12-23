from models.fiscal import LoteCreate, compute_irrf


def test_irrf_exempt_batch_ignores_rate_and_manual_override():
    assert compute_irrf(1_250.00, 4.8, None, sem_irrf=True) == 0.0
    assert compute_irrf(1_250.00, 4.8, 50.00, sem_irrf=True) == 0.0


def test_regular_batch_keeps_existing_irrf_calculation():
    assert compute_irrf(1_250.00, 4.8, None) == 60.0
    assert compute_irrf(1_250.00, 4.8, 57.35) == 57.35


def test_exempt_batch_can_be_created_without_specifying_rate():
    lote = LoteCreate(projeto_id="projeto-teste", titulo="Empenho 001", sem_irrf=True)
    assert lote.sem_irrf is True
    assert lote.aliquota == 0
